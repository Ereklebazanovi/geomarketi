import { isLocale } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/og-card";
import { DEFAULT_LOCALE } from "@/types";

/**
 * მთავარი გვერდის გაზიარების ბარათი.
 *
 * ⚠ ეს ფაილი `[locale]` სეგმენტშია, ანუ ნაგულისხმევად ქვემდგომ გვერდებზეც
 * ვრცელდება. პროდუქტის გვერდი საკუთარ ფოტოს `generateMetadata`-ში აყენებს
 * და ის უპირატესია — გადამოწმებულია build-ის შემდეგ, რომ პროდუქტს
 * Cloudinary-ის ფოტო შერჩა და არა ეს ბარათი.
 */

export const alt = "Geo Marti";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  return renderOgCard(s.home.metaTitle, s.home.ogSubtitle);
}
