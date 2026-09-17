import { t } from "../../i18n.ts";
import { toTetri } from "../../money.ts";
import type { OrderItem } from "../../../types/index.ts";
import type { CredoProduct } from "./hash.ts";

/**
 * შეკვეთის ხაზები → კრედოს `products` მასივი.
 *
 * ⚠ ეს ფაილი განზრახ ცალკეა: აქ ცხოვრობს ინტეგრაციის **ერთადერთი
 * გადაუწყვეტელი ორაზროვნება** და როცა ბანკი გვიპასუხებს, შესაცვლელი
 * ერთი ნაგულისხმევი მნიშვნელობაა და არა პროვაიდერის ლოგიკა.
 */

/**
 * `price` ერთეულის ფასია თუ ხაზის სრული ჯამი?
 *
 * ⚠ დოკუმენტაციაში ყველა მაგალითს `amount: 1` აქვს, ანუ ორაზროვნება
 * არსად ჩანს. 2 ცალზე კი ეს ორმაგი თანხის სხვაობაა: `amount: 2,
 * price: 6000` ან 120 ₾-ს ნიშნავს, ან 60-ს.
 *
 * ბანკს კითხვა გაგზავნილია და სატესტო შეკვეთაც შექმნილია
 * (`GMTEST1789564122979`, ჯამი უნდა იყოს 145 ₾ და არა 85 ₾).
 * პასუხამდე ვგზავნით ერთეულის ფასს — ეს არის დარგის ჩვეულებრივი
 * კონვენცია და დოკუმენტის მაგალითებსაც ეწინააღმდეგება.
 */
export type PriceMode = "per-unit" | "line-total";
export const DEFAULT_PRICE_MODE: PriceMode = "per-unit";

/**
 * ⚠ დასახელება ჰეშშიც შედის, ანუ ჭრა ჰეშირებამდე უნდა მოხდეს — ბანკი
 * იმ სტრიქონს გადაითვლის, რომელსაც მივცემთ.
 */
const MAX_TITLE = 120;
const MAX_ID = 50;

export function toCredoProducts(
  items: OrderItem[],
  mode: PriceMode = DEFAULT_PRICE_MODE,
): CredoProduct[] {
  return items.map((item) => ({
    /*
      ⚠ იდენტიფიკატორის ფორმატს დოკუმენტაცია არ ზღუდავს („String"), ჩვენი
      slug-ები კი დეფისებს შეიცავს. ცოცხალი ტესტი მხოლოდ ლათინურ-ციფრულ
      იდენტიფიკატორებზე გავიდა, ასე რომ დეფისი ჯერ დაუმოწმებელია.
      იხ. docs/stage-2-roadmap.md → ღია კითხვები.
    */
    id: item.productId.slice(0, MAX_ID),

    /*
      ქართული დასახელება ბანკთან **გადამოწმებულია** (2026-09-16): `check`
      მიღებულია და UTF-8 პრობლემა არ არსებობს.
    */
    title: t(item.title, "ka").slice(0, MAX_TITLE) || item.productId.slice(0, MAX_ID),

    amount: item.qty,
    price: toTetri(mode === "per-unit" ? item.unitPrice : item.lineTotal),
    type: 0,
  }));
}

/** ჯამი თეთრში — იმ ინტერპრეტაციით, რომლითაც ვგზავნით. */
export function payloadTotalTetri(
  products: CredoProduct[],
  mode: PriceMode = DEFAULT_PRICE_MODE,
): number {
  return products.reduce(
    (sum, p) => sum + (mode === "per-unit" ? p.amount * p.price : p.price),
    0,
  );
}
