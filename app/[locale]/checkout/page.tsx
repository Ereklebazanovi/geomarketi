import type { Metadata } from "next";
import { getAdminDb } from "@/lib/firebase-admin";
import { isValidDocId } from "@/lib/firestore-ids";
import { isLocale } from "@/lib/i18n";
import { mapPaymentSettings } from "@/lib/mappers";
import { strings } from "@/lib/ui-strings";
import CheckoutClient from "@/components/checkout/CheckoutClient";
import { DEFAULT_LOCALE, type InstallmentTerms, type PaymentMethod } from "@/types";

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

/**
 * „ყიდვა" პროდუქტის გვერდიდან — `?buy=<productId>&method=installment`.
 *
 * ⚠ პარამეტრი **იდენტიფიკატორია და არა ფასი ან დასახელება**: შიგთავსს
 * სერვერი ისედაც ხელახლა კითხულობს (`/api/cart/validate` და
 * `/api/orders`), ანუ მისამართის ხელით შეცვლა მხოლოდ სხვა ნივთს
 * აირჩევს და ვერაფერს გააყალბებს.
 *
 * ⚠ რატომ მისამართში და არა კალათაში: „ჩავდოთ კალათაში და გადავიყვანოთ"
 * ნიშნავდა, რომ მიტოვებული ყიდვა მყიდველის კალათაში დარჩებოდა — და
 * იმ ნივთებს შეერეოდა, რომლებიც მან შეგნებულად შეინახა.
 */
function readDirect(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return "";

  /*
    ⚠ ვალიდაცია აქვეა: არასწორი იდენტიფიკატორი Firestore-ს ქსელამდე
    ააგდებინებს შეცდომას, ანუ checkout ცარიელ ეკრანს აჩვენებდა მიზეზის
    გარეშე. ასეთ პარამეტრს უბრალოდ ვაიგნორებთ და კალათა მუშაობს.
  */
  return isValidDocId(raw) ? raw : "";
}

export default async function CheckoutPage({
  params,
  searchParams,
}: PageProps<"/[locale]/checkout">) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;

  const query = await searchParams;
  const directProductId = readDirect(query.buy);

  /*
    წინასწარ არჩეული მეთოდი — „განვადებით ყიდვა" ღილაკიდან. მისი
    ჩართულობა ქვემოთ მაინც მოწმდება: თუ არხი გამორთულია, არჩევანი
    უბრალოდ იგნორირდება და ნაგულისხმევი რჩება.
  */
  const requestedMethod = Array.isArray(query.method) ? query.method[0] : query.method;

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

  /*
    ⚠ მეთოდი მხოლოდ მაშინ გადაეცემა, როცა ის **ნამდვილად ჩართულია**.
    სხვაგვარად მისამართის ხელით შეცვლა გამორთულ არხს აირჩევდა და
    შეკვეთა 409-ით ჩავარდებოდა.

    ⚠ **ნაგულისხმევი კურიერთან გადახდაა და არა განვადება** (2026-09-22).

    აქამდე `CheckoutClient` სიის პირველ ჩართულ მეთოდს ირჩევდა, სია კი
    განვადებით იწყება — ანუ კალათიდან მოსული ადამიანიც განვადების
    რეჟიმში ხვდებოდა, თუნდაც ის საერთოდ არ აერჩია. ეს არა მხოლოდ
    დამაბნეველია: განვადება ბანკში **საკრედიტო განაცხადია** და მისი
    შემთხვევით დაწყება ადამიანის კრედიტ-ისტორიას ეხება.

    ახლა განვადება მხოლოდ შეგნებული არჩევანით ირთვება — „განვადებით
    ყიდვის" ღილაკით (`?method=installment`) ან რადიოთი ეკრანზე.

    ⚠ `?? ""` ბოლოში საჭიროა: თუ კურიერთან გადახდა გამორთულია,
    არჩევანს `CheckoutClient` პირველ ჩართულ მეთოდზე დააბრუნებს —
    ცარიელი ეკრანის ან გამორთული ღილაკის ნაცვლად.
  */
  const preselect =
    methods.find((m) => m === requestedMethod) ??
    methods.find((m) => m === "cash_on_delivery") ??
    "";

  return (
    <CheckoutClient
      locale={locale}
      methods={methods}
      installment={installment}
      directProductId={directProductId}
      preselect={preselect}
    />
  );
}
