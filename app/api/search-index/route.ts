import { getCategories, getProducts } from "@/lib/server-data";
import type { SearchIndex } from "@/types";

/**
 * ძებნის მსუბუქი ინდექსი ნავბარის მინიშნებებისთვის.
 *
 * ⚠ რატომ route და არა ლეიაუტიდან გადაცემა: Navbar ყოველ გვერდზეა და
 * პროდუქტების სიის prop-ად გადაცემა ნიშნავს, რომ 400 ჩანაწერი საიტის
 * ყოველი პასუხის შიგნით მოხვდება — მთავარზეც, ბლოგზეც, იურიდიულ
 * გვერდზეც. აქ კი სია ერთხელ ჩამოდის, მხოლოდ მაშინ, როცა ვიზიტორი
 * ძებნას ნამდვილად იწყებს.
 *
 * ⚠ `force-static`: Next 16-ში GET route ნაგულისხმევად არ ქეშირდება, ანუ
 * ამის გარეშე ყოველი ძებნის დაწყება Firestore-ის ორ სრულ კოლექციურ
 * წაკითხვას ნიშნავდა. force-static-ით პასუხი build-ზე იხატება და
 * `revalidate`-ის რიტმით ახლდება. 2026-08-19-ის გაკვეთილი: წაკითხვები
 * ითვლება და ლიმიტის ამოწურვა მთელ საიტს აქრობს.
 *
 * წაკითხვები აქ პრაქტიკულად უფასოა: `getProducts`/`getCategories`
 * `lib/server-data.ts`-ის memo-ში ზის და build-ის დროს იმავე მონაცემს
 * გვერდებთან ერთად იზიარებს.
 *
 * ადმინის ცვლილებაზე ქეშს `/api/admin/revalidate` ასუფთავებს — ის ამ
 * გზასაც ცხადად ასახელებს, თორემ ახალი პროდუქტი კატალოგში მაშინვე
 * გამოჩნდებოდა, მინიშნებებში კი ნახევარი საათით დაიგვიანებდა.
 */

export const dynamic = "force-static";
export const revalidate = 1800;

export async function GET() {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);

  const payload: SearchIndex = {
    categories: Object.fromEntries(categories.map((c) => [c.id, c.name])),
    products: products.map((p) => ({
      slug: p.slug,
      title: p.title,
      categoryId: p.categoryId,
      brand: p.brand ?? "",
      sku: p.sku ?? "",
      image: p.images[0] ?? "",
      price: p.isNegotiable ? null : p.price,
    })),
  };

  return Response.json(payload);
}
