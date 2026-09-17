/**
 * კრედოს კონფიგურაცია გარემოს ცვლადებიდან.
 *
 * ⚠ წაკითხვა **ზარმაცია** — ზუსტად იმავე მიზეზით, რითაც
 * `lib/firebase-admin.ts` ინიციალიზაციას აჭიანურებს: `next build` route-ების
 * კონფიგს აგროვებს და მოდულს ასრულებს. მოდულის დონეზე შემოწმება ბილდს
 * ჩააგდებდა იმ მანქანაზე, სადაც გასაღებები არ დევს.
 *
 * ⚠ `CREDO_SECRET` მხოლოდ სერვერზეა. `NEXT_PUBLIC_` პრეფიქსი არასოდეს:
 * სტატუსის endpoint-ს ავტორიზაცია არ აქვს და ჰეში ერთადერთი დაცვაა —
 * ვინც საიდუმლოს იცის, ნებისმიერი შეკვეთის პერსონალურ მონაცემებს
 * წაიკითხავს.
 */

export const CREDO_ORDER_URL = "https://ganvadeba.credo.ge/widget_api/order.php";

/**
 * ⚠ სტატუსის გზა **სხვა base path-ზეა** (`/widget/`, და არა
 * `/widget_api/`). ერთი ასოს შეცდომა 404-ს იძლევა და შეცდომა
 * ავტორიზაციის პრობლემად გამოიყურება.
 */
export const CREDO_STATUS_URL = "https://ganvadeba.credo.ge/widget/api.php";

/** მერჩანტის კაბინეტი — პანელი აქ აგზავნის მენეჯერს სტატუს 12-ზე. */
export const CREDO_MERCHANT_CABINET = "https://merchants.credo.ge";

export const CREDO_TIMEOUT_MS = 15_000;

export type CredoConfig = {
  /** სტრიქონი — ჰეშში ასე ჩაჯდება */
  merchantId: string;
  secret: string;
};

export function getCredoConfig(): CredoConfig {
  const merchantId = process.env.CREDO_MERCHANT_ID?.trim();
  const secret = process.env.CREDO_SECRET;

  if (!merchantId || !secret) {
    throw new Error("კრედო არ არის კონფიგურირებული: CREDO_MERCHANT_ID / CREDO_SECRET");
  }

  return { merchantId, secret };
}
