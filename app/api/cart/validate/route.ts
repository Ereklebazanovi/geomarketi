import {
  buildValidation,
  categoryAllowsCart,
  categoryIsBulky,
  collectCategoryIds,
  parseCartInput,
  type DocRecord,
} from "@/lib/cart-rules";
import { getAdminDb } from "@/lib/firebase-admin";
import { clientIp, rateLimiter } from "@/lib/rate-limit";
import type { CartValidation } from "@/types";

/**
 * კალათის სერვერული გადამოწმება — კალათის **ერთადერთი ჭეშმარიტება**.
 *
 * ბრაუზერი მხოლოდ `{productId, qty}`-ს ინახავს (იხ. `types/index.ts` →
 * `CartLine`). ყველაფერს დანარჩენს — დასახელებას, ფოტოს, ფასს, მარაგის
 * ზღვარს და ჯამს — ეს გზა აბრუნებს.
 *
 * ⚠ თავად წესები აქ არ წერია: ისინი `lib/cart-rules.ts`-შია, რადგან იმავე
 * გადაწყვეტილებას `/api/orders`-ის ტრანზაქციაც იღებს. ორი ასლი იმას
 * ნიშნავდა, რომ კალათა ერთს აჩვენებდა და შეკვეთა მეორეს ჩაწერდა.
 *
 * ⚠ წაკითხვები ორ პაკეტშია (`getAll`) და არა თითო ხაზზე ერთი: 2026-08-19-ს
 * Firestore-ის ლიმიტმა ამ პროექტში build ჩააგდო და საიტი ვერ განთავსდა
 * (docs/status.md). 50-ხაზიანი კალათა აქ 2 მოთხოვნაა, არა 100.
 */

/* ერთი ბრაუზერიდან წუთში 30 გადამოწმება — რაოდენობის ისრებს ეს ჰყოფნით. */
const limiter = rateLimiter("cart-validate", 60_000, 30);

const EMPTY: CartValidation = { lines: [], removed: [], subtotal: 0, hasBulky: false };

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (limiter.limited(ip)) {
    return Response.json({ error: "ძალიან ბევრი მოთხოვნა. სცადეთ ცოტა ხანში." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ error: "არასწორი მოთხოვნა" }, { status: 400 });
  }

  const { lines: input, invalid } = parseCartInput((body as Record<string, unknown>).lines);

  if (input.length === 0) {
    return Response.json({
      ...EMPTY,
      removed: invalid.map((productId) => ({ productId, issue: "not_found" as const })),
    });
  }

  const db = getAdminDb();

  try {
    const productSnaps = await db.getAll(
      ...input.map((l) => db.collection("products").doc(l.productId)),
    );
    const products: DocRecord[] = productSnaps.map((doc) => ({
      id: doc.id,
      data: doc.exists ? (doc.data() ?? {}) : null,
    }));

    /*
      `purchaseMode` კატეგორიაზეა და არა პროდუქტზე, ანუ ნივთის კალათისეულობა
      პროდუქტის დოკუმენტიდან **არ ჩანს**. კატეგორიებს ცალკე პაკეტად
      ვკითხულობთ და მხოლოდ იმდენს, რამდენი განსხვავებულიც შეგვხვდა.
    */
    const categoryIds = collectCategoryIds(products);
    const cartAllowed = new Set<string>();

    /*
      ⚠ მსხვილგაბარიტიანობა **იმავე** დოკუმენტებიდან იკითხება და ახალ
      მოთხოვნას არ ხარჯავს: კატეგორიები ისედაც წამოღებულია.
    */
    const bulky = new Set<string>();

    if (categoryIds.length > 0) {
      const categorySnaps = await db.getAll(
        ...categoryIds.map((id) => db.collection("categories").doc(id)),
      );
      for (const doc of categorySnaps) {
        const data = doc.exists ? doc.data() : null;
        if (categoryAllowsCart(data)) cartAllowed.add(doc.id);
        if (categoryIsBulky(data)) bulky.add(doc.id);
      }
    }

    limiter.record(ip);
    return Response.json(buildValidation(input, products, cartAllowed, invalid, bulky));
  } catch (err) {
    console.error("[cart] გადამოწმება ჩავარდა", err);
    return Response.json({ error: "კალათა ვერ შემოწმდა" }, { status: 500 });
  }
}
