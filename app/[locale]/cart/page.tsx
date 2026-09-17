import type { Metadata } from "next";
import { isLocale } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import CartClient from "@/components/cart/CartClient";
import { DEFAULT_LOCALE, LOCALES } from "@/types";

/**
 * კალათის გვერდი.
 *
 * ⚠ სერვერული მონაცემი აქ არ იკითხება და ეს განზრახაა: კალათა ბრაუზერშია,
 * მისი შიგთავსი კი `/api/cart/validate`-იდან მოდის. ანუ გვერდის კარკასი
 * სტატიკურად პრერენდერდება და Firestore-ს ვიზიტზე არ ვაწუხებთ.
 */

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/cart">): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  return {
    title: s.cart.title,
    /*
      კალათა პირადი და ცვალებადია — ინდექსში მისი ადგილი არ არის.
      ძებნის შედეგებში მოხვედრილი ცარიელი კალათა მხოლოდ დააზიანებდა.
    */
    robots: { index: false, follow: true },
  };
}

export default async function CartPage({ params }: PageProps<"/[locale]/cart">) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;

  return <CartClient locale={locale} />;
}
