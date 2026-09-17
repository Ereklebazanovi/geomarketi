import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Georgian } from "next/font/google";
import { notFound } from "next/navigation";
import { LocaleProvider } from "@/lib/locale-context";
import { isLocale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { GSC_VERIFICATION } from "@/lib/analytics";
import { getCategories, getSiteSettings } from "@/lib/server-data";
import Navbar from "@/components/layout/Navbar";
import PageTransition from "@/components/layout/PageTransition";
import PwaSetup from "@/components/layout/PwaSetup";
import Footer from "@/components/layout/Footer";
import Analytics from "@/components/layout/Analytics";
import { LOCALES } from "@/types";
import "../globals.css";

/**
 * საიტის root layout.
 *
 * Next.js 16-ში root layout შეიძლება დინამიურ სეგმენტში იდოს — სწორედ
 * ლოკალიზაციისთვის. ეს გვაძლევს სწორ `<html lang>`-ს უკვე სერვერზე
 * (და არა ჰიდრატაციის შემდეგ), რაც hreflang-ისა და ინდექსაციისთვის მნიშვნელოვანია.
 *
 * `app/admin/*`-ს საკუთარი root layout აქვს: სტატიკური სეგმენტი დინამიურზე
 * უპირატესია, ამიტომ /admin ამ ხეში არ ხვდება.
 *
 * ტიპოგრაფია (იხ. globals.css):
 *   --font-display → BPG Nino Mtavruli — ლოგო, სექციების სათაურები
 *   --font-sans    → Noto Sans Georgian — ტექსტი, პროდუქტის დასახელება, ფასი
 *   --font-latin   → Inter — en / ru
 */

/*
  ⚠ `weight`-ის სია მოხსნა უშედეგოა — გამოცდილია.

  დოკუმენტაცია ამბობს, რომ წონების მასივი არა-ცვლადი ფონტისთვისაა, Noto
  Sans Georgian კი ცვლადია — ანუ მოხსნას ფაილების შემცირება უნდა მოეტანა.
  2026-08-22-ის გაზომვამ სუფთა build-ზე აჩვენა, რომ ჩამოტვირთული ბაიტები
  ბიტში ბიტამდე იგივეა. თუ ხელახლა მოგინდება, ჯერ ეს წაიკითხე.
*/
const notoGeorgian = Noto_Sans_Georgian({
  variable: "--font-noto-georgian",
  subsets: ["georgian", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

/*
  ⚠ `preload: false` განზრახაა.

  ქართულ გვერდზე Inter მხოლოდ სარეზერვოა (globals.css: `--font-sans` =
  Noto, მერე Inter) და ტექსტს არასოდეს ხატავს — გადამოწმებულია, /ka-ზე
  რეალურად გამოყენებული ოჯახებია მხოლოდ Noto Sans Georgian და BPG Nino
  Mtavruli. preload კი მის latin ფაილს ყოველ გვერდზე ეწეოდა.

  2026-08-22-ის გაზომვა (ბრაუზერის ნამდვილი მოთხოვნებით):

      preload-ით:      /ka 169 KB   /en 236 KB   /ru 236 KB
      preload-ის გარეშე: /ka 150 KB   /en 217 KB   /ru 217 KB

  ⚠ ფასი: /en და /ru-ზე Inter preload-ის მინიშნებას კარგავს და ბრაუზერი
  მას CSS-ის დამუშავების შემდეგ აღმოაჩენს. უხილავ ტექსტს ეს არ იწვევს,
  რადგან `display: "swap"` ისედაც გვაქვს — ასოები მაშინვე იხატება
  სისტემური ფონტით და შემდეგ ჩანაცვლდება.

  ⚠ გაზომვის გაკვეთილი: HTML-ში preload-ის ტეგების დათვლა ატყუებს —
  ზარმაცად ჩატვირთულ ფაილებს ვერ ხედავს. მხოლოდ
  `performance.getEntriesByType('resource')` ამბობს სიმართლეს.
*/
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "cyrillic"],
  display: "swap",
  preload: false,
});



export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Geo Marti | საყოფაცხოვრებო და ციფრული ტექნიკა",
    template: "%s | Geo Marti",
  },
  description:
    "საყოფაცხოვრებო და ციფრული ტექნიკა: მობილურები, ტელევიზორები, სარეცხი მანქანები, სამზარეულოს ტექნიკა და სხვა.",
  /*
    ⚠ `icon` აქ ცხადად აღარ ეწერება. `app/favicon.ico`-ს Next თვითონ პოულობს
    და ჰეშიანი მისამართით დებს (`/favicon.ico?favicon.xxxx.ico`) — სწორედ ეს
    ჰეში აიძულებს ბრაუზერს ახალი ხატულის ჩამოტვირთვას ლოგოს შეცვლის შემდეგ.
    ჩვენი ხელით დამატებული `icon: "/favicon.ico"` მეორე, უჰეშო ბმულს ამატებდა
    და ქეშის განახლების ამ მექანიზმს აზრს უკარგავდა.

    `apple` პირიქით, საჭიროა: ფაილი `public/`-შია და არა `app/`-ში, ანუ
    ავტომატურად ვერ აღმოჩნდება.
  */
  icons: { apple: "/apple-touch-icon.png" },

  /*
    Search Console-ის დადასტურება.

    ⚠ `verification` მხოლოდ მაშინ ეწერება, როცა კოდი ნამდვილად გვაქვს:
    ცარიელი `<meta name="google-site-verification" content="">` Google-ს
    დადასტურებას ჩააგდებინებდა და მიზეზი ძნელი დასაჭერი იქნებოდა —
    ტეგი ხომ ადგილზეა.
  */
  ...(GSC_VERIFICATION ? { verification: { google: GSC_VERIFICATION } } : {}),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fa660f", // ლოგოს აქცენტი, იხ. globals.css
};

/**
 * §10.3: ISR და არა force-dynamic — ყოველი ვიზიტი Firestore-ის წაკითხვას
 * აღარ ნიშნავს. ადმინის ცვლილებაზე /api/admin/revalidate ასუფთავებს.
 */
export const revalidate = 1800;

/** სამივე ლოკალი build-ზე პრერენდერდება. */
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export default async function LocaleRootLayout({ children, params }: LayoutProps<"/[locale]">) {
  // Next.js 16: params ყოველთვის Promise-ია, სინქრონული წვდომა წაშლილია
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const [categories, settings] = await Promise.all([getCategories(), getSiteSettings()]);

  return (
    <html
      lang={locale}
      className={`lang-${locale} ${notoGeorgian.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <LocaleProvider initialLocale={locale}>
          <Navbar categories={categories} settings={settings} />
          {/*
            ⚠ ანიმაცია მხოლოდ `main`-ს ეხება და არა ნავიგაციას/ფუთერს:
            ისინი ყველა გვერდზე ერთნაირია და მათი ციმციმი გადასვლას
            „გადატვირთვად" აქცევდა. სწორედ ეს განასხვავებს გლუვ გადასვლას
            გვერდის ხელახლა ჩატვირთვისგან.
          */}
          <main className="flex-1">
            <PageTransition>{children}</PageTransition>
          </main>
          <Footer categories={categories} settings={settings} locale={locale} />
          <PwaSetup locale={locale} />
          <Analytics />
        </LocaleProvider>
      </body>
    </html>
  );
}
