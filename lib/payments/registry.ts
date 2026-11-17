import { credoProvider } from "./credo/index.ts";
import type {
  PaymentMethod,
  PaymentProvider,
  PaymentProviderId,
  PaymentSettings,
} from "../../types/index.ts";

/**
 * გადახდის პროვაიდერების რეესტრი.
 *
 * ⚠ **ეს არის ის ერთი ფაილი, რომელიც ახალი ბანკის დამატებისას იცვლება.**
 * BOG ან TBC = ახალი საქაღალდე `lib/payments/`-ში + ერთი ჩანაწერი ქვემოთ.
 * `/api/orders`, checkout და პანელი უცვლელი რჩება — სწორედ ეს იყო
 * აბსტრაქციის ერთადერთი მიზანი.
 */
const PROVIDERS: readonly PaymentProvider[] = [credoProvider];

export function getProviderById(id: PaymentProviderId): PaymentProvider | null {
  return PROVIDERS.find((p) => p.id === id) ?? null;
}

/**
 * პროვაიდერი **უკვე დაწყებული** გადახდის სტატუსის შესამოწმებლად
 * (cron, პანელის „სტატუსის შემოწმება“).
 *
 * ⚠ **ლიმიტები და ჩამრთველი აქ განზრახ არ მოწმდება** (`pickProvider`-ისგან
 * განსხვავებით). ისინი ახალი განაცხადის შექმნის წესია. არსებული შეკვეთა
 * ბანკში უკვე არის და მის ბედს ბანკი წყვეტს. 2026-11-17-მდე სტატუსიც
 * `pickProvider`-ით მოწმდებოდა, ანუ:
 *   - ზედა ზღვრის დაბრუნებისას (მაგ. 12 000) უფრო ძვირი შეკვეთები აღარ
 *     მოწმდებოდა: კლიენტი ბანკში იხდიდა, ჩვენთან კი „მოლოდინში“ რჩებოდა;
 *   - კრედოს დროებით გამორთვისას **ყველა** მიმდინარე განვადება ჩერდებოდა.
 *
 * შეკვეთაზე ჩაწერილი `providerId` ითვლება (`startPayment` წერს მას ბანკის
 * კოდთან ერთად). მის გარეშე მეთოდით ვეძებთ, ისევ ლიმიტების გარეშე.
 */
export function providerForPayment(payment: {
  method: PaymentMethod;
  providerId: PaymentProviderId | null;
}): PaymentProvider | null {
  if (payment.providerId) return getProviderById(payment.providerId);
  return PROVIDERS.find((p) => p.method === payment.method) ?? null;
}

/**
 * მეთოდისა და თანხისთვის ვარგისი პროვაიდერი.
 *
 * ⚠ **fail-closed**: `null` ბრუნდება, თუ პროვაიდერი გამორთულია,
 * პარამეტრები არ არსებობს ან თანხა ზღვრებში არ ჯდება. `settings/payments`
 * ნაგულისხმევად ყველაფერს გამორთულად აბრუნებს, ანუ კოდის განთავსება
 * თავისთავად არც ერთ არხს არ რთავს.
 *
 * ⚠ თანმიმდევრობას მნიშვნელობა აქვს: პირველი ვარგისი იგებს. როცა
 * რამდენიმე განვადება ერთდროულად იქნება ჩართული, აქ გადაწყდება
 * ნაგულისხმევი — და არა შემთხვევით.
 */
export function pickProvider(
  method: PaymentMethod,
  amount: number,
  settings: PaymentSettings,
): PaymentProvider | null {
  if (!settings.methods[method]) return null;

  for (const provider of PROVIDERS) {
    if (provider.method !== method) continue;

    const providerSettings = settings.providers[provider.id];
    if (!providerSettings) continue;

    if (provider.supports(amount, providerSettings)) return provider;
  }

  return null;
}

/**
 * პროვაიდერის საკომისიო `settings/payments`-იდან.
 *
 * ⚠ ციფრი კოდში არ იწერება (იგივე პრინციპი, რაც `ProviderSettings`-ს აქვს):
 * კრედოსთან ის 3%-ია, მაგრამ ხელშეკრულებით იცვლება და დეპლოის ლოდინი
 * ამას არ უნდა სჭირდებოდეს.
 *
 * ⚠ არარსებობაზე `0` ბრუნდება და არა ვარაუდი: ჩაწერილი 0 ნიშნავს
 * „საკომისიო ამ შეკვეთაზე არ ვიცით", გამოგონილი 0.03 კი ბუღალტერიას
 * მცდარ ციფრს მისცემდა.
 */
export function providerFeeRate(settings: PaymentSettings, id: PaymentProviderId): number {
  const rate = settings.providers[id]?.feeRate;
  return typeof rate === "number" && Number.isFinite(rate) && rate > 0 ? rate : 0;
}

/** დიაგნოსტიკისთვის: რომელი პროვაიდერები არსებობს კოდში. */
export const REGISTERED_PROVIDER_IDS: readonly PaymentProviderId[] = PROVIDERS.map((p) => p.id);
