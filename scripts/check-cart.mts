/**
 * კალათის სერვერული გადამოწმების დიაგნოსტიკა.
 *
 * გაშვება (dev სერვერი უნდა მუშაობდეს):
 *   npm run dev
 *   npm run check:cart
 *
 * ⚠ თუ პორტი 3000 დაკავებულია, `next dev` ჩუმად 3001-ზე ადის და სკრიპტი
 * სხვის სერვერს დაარტყამს. ასეთ შემთხვევაში პორტი ცხადად მიუთითე:
 *   CART_CHECK_URL=http://localhost:3001/api/cart/validate npm run check:cart
 *
 * რას პასუხობს:
 *   1. რამდენი კატეგორიაა `cart` რეჟიმში — ანუ საერთოდ არის თუ არა
 *      კატალოგში ონლაინ საყიდელი ნივთი. ნაგულისხმევი `quote`-ია, ამიტომ
 *      ეს ნული შეიძლება იყოს და ამის გამოცნობა არ ღირს
 *   2. მუშაობს თუ არა `/api/cart/validate`-ის დამცავი გზები: `quote`
 *      ნივთი, არარსებული და დაცული იდენტიფიკატორი, რაოდენობის ზღვარი
 *   3. თუ `cart`-რეჟიმის პროდუქტი მოიძებნა — გადის თუ არა წარმატებული
 *      გზაც: ჯამი, მარაგის ზღვარი, ფასის ცვლილების ამოცნობა
 *
 * ⚠ მხოლოდ კითხვა — ბაზაში არაფერი იწერება.
 */

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const BASE = process.env.CART_CHECK_URL ?? "http://localhost:3000/api/cart/validate";

function init() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    console.error("❌ Firebase Admin-ის ცვლადები აკლია (.env.local)");
    process.exit(1);
  }
  if (!getApps().length) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
  return getFirestore();
}

type Probe = { label: string; body?: unknown; raw?: string; expect: string };

async function probe({ label, body, raw, expect }: Probe) {
  let res: Response;
  try {
    res = await fetch(BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: raw ?? JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    console.error(`\n❌ ${BASE} არ პასუხობს. გაშვებულია "npm run dev"?`);
    process.exit(1);
  }

  const text = await res.text();
  console.log(`\n▸ ${label}`);
  console.log(`  მოსალოდნელი: ${expect}`);
  console.log(`  HTTP ${res.status}  ${text.slice(0, 500)}`);
}

async function main() {
  const db = init();

  // ── 1. რეჟიმების სურათი ──
  const cats = await db.collection("categories").get();
  const cartCategories = cats.docs.filter(
    (c) => c.data().purchaseMode !== "quote" && c.data().isActive !== false,
  );

  console.log(`\nკატეგორიები: სულ ${cats.size}, cart-რეჟიმში ${cartCategories.length}`);
  if (cartCategories.length === 0) {
    console.log("  ⚠ ონლაინ საყიდელი ნივთი კატალოგში არ არის.");
    console.log("    კალათა ტექნიკურად მუშაობს, მაგრამ ყველა ნივთს `quote_only` დაუბრუნდება.");
    console.log("    რეჟიმი პანელში იცვლება: /admin/categories");
  } else {
    console.log(`  🛒 ${cartCategories.map((c) => c.id).join(", ")}`);
  }

  /*
    ── 2. ნიმუშების შერჩევა ──

    ⚠ მთელი კოლექცია განზრახ არ იკითხება. ამ პროექტში Firestore-ის დღიური
    ლიმიტი უკვე ერთხელ ამოიწურა და საიტი ვერ განთავსდა (docs/status.md);
    დიაგნოსტიკა, რომელსაც ხშირად უშვებ, ამაში წვლილს არ უნდა დებდეს.
  */
  const cartIds = cartCategories.slice(0, 30).map((c) => c.id); // `in` მაქსიმუმ 30-ს იღებს

  const quoteSnap = await db.collection("products").where("isActive", "==", true).limit(5).get();
  const quoteSample = quoteSnap.docs.find((p) => !cartIds.includes(p.data().categoryId));

  const buyable =
    cartIds.length === 0
      ? undefined
      : (
          await db.collection("products").where("categoryId", "in", cartIds).limit(10).get()
        ).docs.find((p) => {
          const d = p.data();
          return d.isActive !== false && typeof d.price === "number" && d.isNegotiable !== true;
        });

  // ── 3. დამცავი გზები ──
  console.log(`\n${"=".repeat(60)}\nდამცავი გზები`);

  if (quoteSample) {
    await probe({
      label: `quote-რეჟიმის ნივთი (${quoteSample.id})`,
      body: { lines: [{ productId: quoteSample.id, qty: 2 }] },
      expect: 'removed: [{ issue: "quote_only" }], subtotal 0',
    });
  }

  await probe({
    label: "არარსებული პროდუქტი",
    body: { lines: [{ productId: "no-such-product-xyz", qty: 1 }] },
    expect: 'removed: [{ issue: "not_found" }]',
  });

  await probe({
    label: "Firestore-ის დაცული სახელი (ბაზამდე არ მიდის)",
    body: { lines: [{ productId: "__proto__", qty: 1 }] },
    expect: 'removed: [{ issue: "not_found" }]',
  });

  await probe({
    label: "არა-JSON სხეული",
    raw: "ეს JSON არ არის",
    expect: "HTTP 400",
  });

  // ── 4. წარმატებული გზა ──
  console.log(`\n${"=".repeat(60)}\nწარმატებული გზა`);

  if (!buyable) {
    console.log("\n⏭  გამოტოვებულია: cart-რეჟიმის პროდუქტი კატალოგში არ მოიძებნა.");
    console.log("   როგორც კი პანელში ერთი კატეგორია მაინც გადავა `cart`-ზე,");
    console.log("   ეს სკრიპტი ჯამსაც და მარაგის ზღვარსაც ავტომატურად შეამოწმებს.\n");
    return;
  }

  const price = buyable.data().price as number;

  await probe({
    label: `ნამდვილი ნივთი, 2 ცალი (${buyable.id}, ${price} ₾)`,
    body: { lines: [{ productId: buyable.id, qty: 2 }] },
    expect: `lineTotal ${Math.round(price * 2 * 100) / 100}, subtotal იგივე`,
  });

  await probe({
    label: "რაოდენობის ზღვარი (99999 → მარაგი ან 99)",
    body: { lines: [{ productId: buyable.id, qty: 99999 }] },
    expect: 'qty ≤ 99; თუ მარაგი ნაკლებია — issues: ["qty_reduced"]',
  });

  await probe({
    label: "ფასი შეიცვალა მას შემდეგ, რაც მომხმარებელმა ნახა",
    body: { lines: [{ productId: buyable.id, qty: 1, expectedUnitPrice: price + 1 }] },
    expect: 'issues: ["price_changed"], unitPrice ნამდვილი',
  });

  console.log("");
}

main().catch((err) => {
  console.error("\n❌ ვერ შესრულდა:", err);
  process.exit(1);
});
