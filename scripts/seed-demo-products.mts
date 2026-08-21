/**
 * სატესტო პროდუქტები, მხოლოდ დიზაინის და ფილტრაციის შესაფასებლად.
 *
 *   npm run seed:demo              დაამატებს ან განაახლებს
 *   npm run seed:demo -- --remove  წაშლის ყველას
 *   npm run seed:demo -- --dry     მხოლოდ ფოტოებს შეამოწმებს, არაფერს ჩაწერს
 *
 * ⚠ ეს არ არის კლიენტის პროდუქცია. შეთავაზების §7 ამბობს, რომ ფოტოგრაფია
 * და ტექსტების წერა მოცულობაში არ შედის, §9.5 კი ითხოვს, რომ გაშვებამდე
 * კლიენტმა თითო კატეგორიაში 1-2 ნამდვილი პროდუქტი შეიყვანოს.
 * გაშვებამდე ეს ჩანაწერები აუცილებლად უნდა წაიშალოს.
 *
 * ყველა id იწყება "demo-"-თი, ანუ წაშლა ერთი ბრძანებაა.
 *
 * ფოტოები Unsplash-იდან გადმოდის და ჩვენს Cloudinary-ში იტვირთება — იმავე
 * მიზეზით, რაც seed-category-images.mts-შია აღწერილი: გარე ბმული დღეს
 * მუშაობს, ხვალ არა, და ტრანსფორმაციები მხოლოდ ჩვენს ანგარიშზე მოქმედებს.
 */

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import {
  CATEGORY_FALLBACK_PHOTO,
  DEMO_PRODUCTS,
  LABELS,
  type DemoProduct,
} from "./data/demo-products.mts";

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

function init() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    console.error("❌ Firebase Admin-ის ცვლადები აკლია (.env.local)");
    process.exit(1);
  }
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    console.error("❌ Cloudinary-ის ცვლადები აკლია (.env.local)");
    process.exit(1);
  }
  if (!getApps().length) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
  return getFirestore();
}

const unsplashUrl = (photoId: string, width: number) =>
  `https://images.unsplash.com/${photoId}?w=${width}&q=80&fm=jpg`;

/** ფოტო არსებობს თუ არა. არარსებული ID Unsplash-ზე 404-ს აბრუნებს. */
async function photoExists(photoId: string): Promise<boolean> {
  try {
    const res = await fetch(unsplashUrl(photoId, 100), { method: "HEAD" });
    return res.ok;
  } catch {
    return false;
  }
}

async function uploadRemote(photoId: string, folder: string): Promise<string> {
  const body = new FormData();
  body.append("file", unsplashUrl(photoId, 1200));
  body.append("upload_preset", UPLOAD_PRESET as string);
  body.append("folder", folder);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: "POST",
    body,
  });

  if (!res.ok) {
    throw new Error(`Cloudinary ${res.status}: ${(await res.text()).slice(0, 160)}`);
  }

  const data = (await res.json()) as { secure_url?: string };
  if (!data.secure_url) throw new Error("secure_url არ დაბრუნდა");
  return data.secure_url;
}

/*
  ერთი და იმავე Unsplash ფოტოს ორჯერ ატვირთვას აზრი არ აქვს: სხვადასხვა
  პროდუქტს შეიძლება საერთო კადრი ჰქონდეს, განსაკუთრებით სათადარიგოს შემთხვევაში.
*/
const uploaded = new Map<string, string>();

async function resolvePhoto(photoId: string, categoryId: string, report: string[]): Promise<string> {
  const cached = uploaded.get(photoId);
  if (cached) return cached;

  let useId = photoId;
  if (!(await photoExists(photoId))) {
    const fallback = CATEGORY_FALLBACK_PHOTO[categoryId];
    if (!fallback) throw new Error(`${photoId} არ არსებობს და სათადარიგოც არ აქვს`);
    report.push(`${photoId} → ${fallback} (${categoryId})`);
    useId = fallback;

    const cachedFallback = uploaded.get(useId);
    if (cachedFallback) {
      uploaded.set(photoId, cachedFallback);
      return cachedFallback;
    }
  }

  const url = await uploadRemote(useId, "products");
  uploaded.set(useId, url);
  uploaded.set(photoId, url);
  return url;
}

/*
  ── დამატების თარიღი ──

  ⚠ ყველა ჩანაწერს ერთი `serverTimestamp()` რომ ჰქონდეს, "ჯერ ახალი"
  დალაგება ჩაწერის რიგს იმეორებს. შედეგად კატალოგი შეთავაზების
  კატეგორიებით იწყებოდა და პირველი თორმეტი ბარათი ფასის გარეშე იყო —
  მაღაზიისთვის ყველაზე ცუდი პირველი ეკრანი.

  id-დან გამოთვლილი სტაბილური რიცხვი თარიღებს ბოლო 90 დღეზე ფანტავს:
  კატეგორიები ერევა, შედეგი კი ყოველ გაშვებაზე ერთი და იგივეა.
*/
const SPREAD_DAYS = 90;

function seededCreatedAt(id: string): Date {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  const offsetMs = (hash % (SPREAD_DAYS * 24 * 60)) * 60_000;
  return new Date(Date.now() - offsetMs);
}

function toFirestore(item: DemoProduct, images: string[]) {
  return {
    slug: item.id,
    categoryId: item.categoryId,
    title: item.title,
    description: item.description,
    brand: item.brand,
    sku: item.sku,
    images,
    price: item.price,
    oldPrice: item.oldPrice ?? null,
    isNegotiable: item.price === null,
    inStock: item.inStock !== false,
    isActive: true,
    youtubeUrl: "",
    specs: item.specs.map(({ k, v }) => ({ key: LABELS[k], value: v })),
    updatedAt: FieldValue.serverTimestamp(),
  };
}

async function main() {
  const db = init();
  const remove = process.argv.includes("--remove");
  const dry = process.argv.includes("--dry");

  if (remove) {
    const snap = await db.collection("products").get();
    let n = 0;
    for (const d of snap.docs) {
      if (d.id.startsWith("demo-")) {
        await d.ref.delete();
        n++;
      }
    }
    console.log(`\n✓ წაიშალა ${n} სატესტო პროდუქტი\n`);
    return;
  }

  console.log(`\nსატესტო კატალოგი: ${DEMO_PRODUCTS.length} პროდუქტი\n`);

  const swapped: string[] = [];
  const failed: string[] = [];

  if (dry) {
    // მხოლოდ ფოტოების შემოწმება — არც ატვირთვა, არც ჩაწერა
    const ids = [...new Set(DEMO_PRODUCTS.flatMap((p) => p.photos))];
    console.log(`უნიკალური ფოტო: ${ids.length}\n`);
    let ok = 0;
    for (const id of ids) {
      const exists = await photoExists(id);
      if (exists) ok++;
      else swapped.push(id);
      console.log(`  ${exists ? "✓" : "✗"} ${id}`);
    }
    console.log(`\n  ${ok} არსებობს, ${swapped.length} ვერ მოიძებნა\n`);
    if (swapped.length > 0) {
      console.log("  ვერ მოიძებნა:\n" + swapped.map((s) => `    ${s}`).join("\n") + "\n");
    }
    return;
  }

  let done = 0;
  for (const item of DEMO_PRODUCTS) {
    try {
      const images: string[] = [];
      for (const photoId of item.photos) {
        images.push(await resolvePhoto(photoId, item.categoryId, swapped));
      }

      await db
        .collection("products")
        .doc(item.id)
        .set({ ...toFirestore(item, images), createdAt: seededCreatedAt(item.id) });

      done++;
      console.log(`  + ${item.id}`);
    } catch (err) {
      failed.push(`${item.id}: ${err instanceof Error ? err.message : err}`);
      console.log(`  ✗ ${item.id}`);
    }
  }

  console.log(`\n✓ ${done} პროდუქტი ჩაიწერა, ${uploaded.size} ფოტოს ბმული`);

  if (swapped.length > 0) {
    console.log(`\n⚠ ${swapped.length} ფოტო ვერ მოიძებნა და კატეგორიის ფოტოთი ჩანაცვლდა:`);
    for (const s of swapped) console.log(`    ${s}`);
  }
  if (failed.length > 0) {
    console.log(`\n✗ ${failed.length} ჩავარდა:`);
    for (const f of failed) console.log(`    ${f}`);
  }

  console.log("\n  წასაშლელად: npm run seed:demo -- --remove\n");
}

main().catch((err) => {
  console.error("❌ ვერ შესრულდა:", err);
  process.exit(1);
});
