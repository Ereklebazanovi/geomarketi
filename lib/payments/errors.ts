/**
 * გადახდის პროვაიდერის შეცდომა, რომელსაც ნედლი პასუხი თან მოჰყვება.
 *
 * ⚠ `raw` იმიტომ არის შეცდომაზე მიბმული, რომ ის `payment.events[].raw`-ში
 * ჩაიწეროს. ბანკთან დავისას ეს ერთადერთი მტკიცებულებაა — ჩვეულებრივი
 * `Error("ჩავარდა")` მხოლოდ იმას გვეტყოდა, რომ რაღაც მოხდა.
 */
export class PaymentProviderError extends Error {
  readonly raw: string;
  readonly httpStatus: number;

  constructor(message: string, raw: string, httpStatus = 0) {
    super(message);
    this.name = "PaymentProviderError";
    this.raw = raw;
    this.httpStatus = httpStatus;
  }
}
