import type { PaymentStatus } from "../../../types/index.ts";

/**
 * კრედოს სტატუსი → ჩვენი ნორმალიზებული `PaymentStatus`.
 *
 * წყარო: ინტეგრაციის დოკუმენტაცია v5.1, გვერდი 4.
 *
 * ⚠ `12 DOCUMENT_ASSIGNED` → `committed` არის ის ერთი ხაზი, რომელზეც
 * ფული დგას: სწორედ აქ იწერს კლიენტი ხელშეკრულებას და სწორედ აქედან
 * უნდა გაიგზავნოს საქონელი. თუ ის `approved`-ად ჩაითვლებოდა, შეკვეთა
 * სამუდამოდ დაელოდებოდა „საბოლოო" დადასტურებას, რომელიც აღარ მოვა.
 *
 * ⚠ `5 CLOSED_SUCCESSFULLY` → `settled` მხოლოდ ფულის ჩარიცხვას ნიშნავს
 * და ის **გაგზავნის შემდეგ** ხდება. გაგზავნის პირობად მისი გამოყენება
 * ორმხრივ ლოდინს შექმნიდა.
 */
const MAP: Record<number, PaymentStatus> = {
  // კლიენტს ქმედება სჭირდება
  10: "action_required", // NEED_IDENTIFICATION
  11: "action_required", // DRAFT

  // ბანკი იხილავს — ჩვენგან არაფერია საჭირო
  2: "pending", // SENT
  9: "pending", // SENT_TO_BRANCH
  13: "pending", // SENT_TO_VIDEO_MONITORING
  14: "pending", // SENT_TO_BACK_OFFICE_2

  // დამტკიცებულია, ხელმოწერა ჯერ არაა
  3: "approved", // APPROVED
  4: "approved", // LATEST_APPROVED

  // ⭐ ხელშეკრულება ხელმოწერილია — საქონელი უნდა გაიგზავნოს
  12: "committed", // DOCUMENT_ASSIGNED

  // ფული ჩაირიცხა
  5: "settled", // CLOSED_SUCCESSFULLY

  // დასრულდა უარყოფითად
  6: "declined", // REJECTED
  7: "cancelled", // CANCELED
};

/**
 * ⚠ უცნობი კოდი `pending`-ად ითვლება და არა შეცდომად.
 *
 * ბანკს სტატუსი ნებისმიერ დღეს შეიძლება დაემატოს. `declined` ნაგულისხმევი
 * მარაგს დააბრუნებდა და შეკვეთას გააუქმებდა ცოცხალ განაცხადზე; `pending`
 * კი მხოლოდ იმას ნიშნავს, რომ პოლინგი გაგრძელდება და ადამიანი მოასწრებს
 * ჩარევას. ნედლი კოდი `payment.providerStatus`-ში მაინც ინახება.
 */
export function toPaymentStatus(statusId: unknown): PaymentStatus {
  if (typeof statusId !== "number" || !Number.isFinite(statusId)) return "pending";
  return MAP[statusId] ?? "pending";
}

/** დიაგნოსტიკისთვის: ცნობილი კოდები. */
export const KNOWN_STATUS_IDS: readonly number[] = Object.keys(MAP).map(Number);
