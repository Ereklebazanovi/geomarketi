import { createHash } from "node:crypto";

/**
 * კრედოს ჰეშირება — **ერთადერთი ადგილი**.
 *
 * ორივე ფორმულა გადამოწმებულია დოკუმენტის მაგალითებზე და ცოცხალ API-ზე
 * (2026-09-16, `npm run check:credo -- --send`). ტესტები:
 * `tests/credo.test.mts`.
 *
 * ⚠ **დოკუმენტაციის მე-3 გვერდის ფსევდოკოდი მცდარია.** იქ `FOR EACH`
 * ციკლში ჰეშის აღება წერია, თითქოს თითო პროდუქტზე ცალკე. იმავე გვერდის
 * მაგალითის შედეგი კი მხოლოდ **ერთჯერად, მიწებებულ** ვარიანტს ემთხვევა.
 * თუ ვინმე ოდესმე „გაასწორებს" ამ ფაილს ფსევდოკოდის მიხედვით, ყველა
 * შეკვეთა `check`-ის შეუსაბამობით ჩავარდება.
 *
 * ⚠ ფაილი სუფთაა და შედარებით გზებს იყენებს, რომ `node --test`-მა
 * პირდაპირ შეძლოს მისი ჩატვირთვა.
 */

export type CredoProduct = {
  id: string;
  title: string;
  /** რაოდენობა */
  amount: number;
  /** თეთრი, მთელი რიცხვი */
  price: number;
  /** დოკუმენტაციით ყოველთვის 0 */
  type: number;
};

function md5(value: string): string {
  return createHash("md5").update(value, "utf8").digest("hex");
}

/**
 * ჰეშირებადი სტრიქონი: ყოველი პროდუქტის `id+title+amount+price+type`
 * მიწებებული, ბოლოში საიდუმლო.
 *
 * ⚠ თანმიმდევრობას მნიშვნელობა აქვს: ბანკი ჰეშს იმავე რიგით გადაითვლის,
 * რა რიგითაც `products` მასივი მოვა.
 */
export function buildCheckString(products: CredoProduct[], secret: string): string {
  return products.map((p) => `${p.id}${p.title}${p.amount}${p.price}${p.type}`).join("") + secret;
}

/** `check` — შეკვეთის რეგისტრაციისთვის. */
export function orderCheck(products: CredoProduct[], secret: string): string {
  return md5(buildCheckString(products, secret));
}

/**
 * `hash` — სტატუსის შესამოწმებლად: `md5(merchantId + orderCode + secret)`.
 *
 * ⚠ `merchantId` სტრიქონად ჩაჯდება, თუნდაც მოთხოვნაში რიცხვად იგზავნებოდეს.
 */
export function statusHash(merchantId: string, orderCode: string, secret: string): string {
  return md5(`${merchantId}${orderCode}${secret}`);
}
