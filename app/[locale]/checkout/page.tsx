import type { Metadata } from "next";
import { getAdminDb } from "@/lib/firebase-admin";
import { isLocale } from "@/lib/i18n";
import { mapPaymentSettings } from "@/lib/mappers";
import { strings } from "@/lib/ui-strings";
import CheckoutClient, { type InstallmentTerms } from "@/components/checkout/CheckoutClient";
import { DEFAULT_LOCALE, type PaymentMethod } from "@/types";

/**
 * შეკვეთის გაფორმება.
 *
 * ⚠ გვერდი დინამიურია და ქეშირებას არ ექვემდებარება: ჩართული გადახდის
 * მეთოდები `settings/payments`-იდან იკითხება და პანელში მათი შეცვლა
 * მაშინვე უნდა აისახოს. ქეშირებული checkout იმას ნიშნავდა, რომ გამორთული
 * არხი კიდევ ნახევარი საათი ჩანდეს.
 *
 * ⚠ ერთი Firestore-ის წაკითხვა თითო ნახვაზე. checkout იშვიათად იხსნება
 * (კატალოგის გვერდებთან შედარებით), ამიტომ ეს ხარჯი უმნიშვნელოა — და
 * სამაგიეროდ გამორთული მეთოდი ვიზიტორს ვეღარ შემოგვთავაზებს.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/checkout">): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;

  return {
    title: strings(locale).checkout.title,
    // შეკვეთის გაფორმება პირადი ნაბიჯია — ინდექსში მისი ადგილი არ არის
    robots: { index: false, follow: false },
  };
}

export default async function CheckoutPage({ params }: PageProps<"/[locale]/checkout">) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;

  /*
    ⚠ თუ პარამეტრები ვერ წაიკითხა, ყველა მეთოდი გამორთულად ითვლება და არა
    ჩართულად. მომხმარებელს ფორმა რომ შევთავაზოთ და შემდეგ სერვერმა უარი
    თქვას, უარესია, ვიდრე თავიდანვე გულწრფელი შეტყობინება.
  */
  let methods: PaymentMethod[] = [];
  let installment: InstallmentTerms | null = null;

  try {
    const settings = mapPaymentSettings(
      await getAdminDb().collection("settings").doc("payments").get(),
    );
    methods = (["installment", "card", "cash_on_delivery"] as const).filter(
      (m) => settings.methods[m],
    );

    /*
      ⚠ ლიმიტები და ვადები კლიენტამდე მიდის განზრახ.

      მათ გარეშე მყიდველი 80-ლარიან კალათაზე განვადებას აირჩევდა, შეკვეთა
      შეიქმნებოდა, `pickProvider` კი `null`-ს დააბრუნებდა — შედეგად
      შეკვეთა გადახდის ბმულის გარეშე დარჩებოდა და ადამიანი ვერ მიხვდებოდა,
      რა მოხდა. ახლა მეთოდი თავიდანვე გამორთულია და მიზეზიც წერია.
    */
    const credo = settings.providers.credo;
    if (credo?.enabled) {
      installment = {
        minAmount: credo.minAmount,
        maxAmount: credo.maxAmount,
        monthsFrom: credo.monthsFrom,
        monthsTo: credo.monthsTo,
      };
    }
  } catch (err) {
    console.error("[checkout] settings/payments ვერ წაიკითხა", err);
  }

  return <CheckoutClient locale={locale} methods={methods} installment={installment} />;
}
