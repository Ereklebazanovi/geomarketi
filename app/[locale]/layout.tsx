import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Georgian } from "next/font/google";
import { notFound } from "next/navigation";
import { LocaleProvider } from "@/lib/locale-context";
import { isLocale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { getCategories, getSiteSettings } from "@/lib/server-data";
import Navbar from "@/components/layout/Navbar";
import PwaSetup from "@/components/layout/PwaSetup";
import Footer from "@/components/layout/Footer";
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

const notoGeorgian = Noto_Sans_Georgian({
  variable: "--font-noto-georgian",
  subsets: ["georgian", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});



export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Geo Marti | საყოფაცხოვრებო და ციფრული ტექნიკა",
    template: "%s | Geo Marti",
  },
  description:
    "საყოფაცხოვრებო და ციფრული ტექნიკა: მობილურები, ტელევიზორები, სარეცხი მანქანები, სამზარეულოს ტექნიკა და სხვა.",
  icons: { icon: "/favicon.ico" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d4ed8",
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
          <main className="flex-1">{children}</main>
          <Footer categories={categories} settings={settings} locale={locale} />
          <PwaSetup locale={locale} />
        </LocaleProvider>
      </body>
    </html>
  );
}
