import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/site";
import { isLocale, t, truncateForMeta } from "@/lib/i18n";
import { getSiteSettings } from "@/lib/server-data";
import LegalPage from "@/components/layout/LegalPage";
import { LEGAL_DOCUMENTS, type LegalDocument } from "@/content/legal";
import { DEFAULT_LOCALE, LOCALES } from "@/types";

/**
 * ოთხივე იურიდიული გვერდი ერთ მარშრუტზე: /terms, /returns, /delivery, /privacy.
 *
 * ცალკე ფაილები რომ ყოფილიყო, ოთხივეში ერთი და იგივე კარკასი გამეორდებოდა —
 * განსხვავება მხოლოდ შიგთავსშია, რომელიც content/legal.ts-შია.
 */

export const revalidate = 1800;

const SLUGS = Object.keys(LEGAL_DOCUMENTS) as LegalDocument["slug"][];

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => SLUGS.map((doc) => ({ locale, doc })));
}

function getDocument(slug: string): LegalDocument | null {
  return SLUGS.includes(slug as LegalDocument["slug"])
    ? LEGAL_DOCUMENTS[slug as LegalDocument["slug"]]
    : null;
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/[doc]">): Promise<Metadata> {
  const { locale: raw, doc } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const document = getDocument(doc);

  if (!document) return NOT_FOUND_METADATA;

  return {
    title: t(document.title, locale),
    description: truncateForMeta(t(document.intro, locale)),
    alternates: {
      canonical: `/${locale}/${doc}`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/${doc}`])),
    },
  };
}

export default async function LegalDocumentPage({ params }: PageProps<"/[locale]/[doc]">) {
  const { locale: raw, doc } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;

  const document = getDocument(doc);
  if (!document) notFound();

  const settings = await getSiteSettings();

  return <LegalPage document={document} locale={locale} settings={settings} />;
}
