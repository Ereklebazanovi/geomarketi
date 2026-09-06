import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Download } from "lucide-react";
import { isLocale, t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { getSiteSettings } from "@/lib/server-data";
import LegalRequisites from "@/components/layout/LegalRequisites";
import { LEGAL_DOCUMENTS, type LegalDocument } from "@/content/legal";
import { LEGAL_PDF } from "@/content/legal-pdf";
import { DEFAULT_LOCALE, LOCALES } from "@/types";

/**
 * სრული ხელშეკრულება: ხუთივე დოკუმენტი ერთ გვერდზე, სარჩევით და PDF-ით.
 *
 * ⚠ რატომ არსებობს ცალკე, როცა თითოეული დოკუმენტი უკვე გვაქვს: დამკვეთის
 * იურისტებმა თქვეს, რომ საიტზე პირობები „ამონარიდებად" აღიქმება. ტექსტი
 * იგივეა, შეკრებილი კი აქ არის — ერთი ბმული, რომელსაც კონტრაგენტს ან
 * ბანკს გაუგზავნი. თითოეული დოკუმენტის გვერდი რჩება.
 *
 * ⚠ შიგთავსი `content/legal.ts`-იდან მოდის, ანუ PDF-იც და ეს გვერდიც ერთ
 * წყაროს კითხულობს. თუ ტექსტი შეიცვალა, `npm run build:legal` ხელახლა
 * უნდა გაეშვას, თორემ PDF ძველი დარჩება (თარიღი გვერდზე ამას აჩვენებს).
 */

export const revalidate = 1800;

const ORDER: LegalDocument["slug"][] = ["terms", "delivery", "returns", "warranty", "privacy"];

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/agreement">): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  return {
    title: s.agreement.title,
    description: s.agreement.metaDescription,
    alternates: {
      canonical: `/${locale}/agreement`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/agreement`])),
    },
  };
}

export default async function AgreementPage({ params }: PageProps<"/[locale]/agreement">) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);
  const settings = await getSiteSettings();

  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <nav className="mb-4 flex items-center gap-1 text-xs text-muted">
        <Link href={`/${locale}`} className="transition-colors hover:text-accent">
          {s.nav.home}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-body">{s.agreement.title}</span>
      </nav>

      <h1 className="font-display text-2xl text-ink lg:text-3xl">{s.agreement.title}</h1>
      <p className="mt-3 text-base text-body">{s.agreement.intro}</p>

      {/* PDF: სტატიკური ფაილი, ანუ ჩამოტვირთვა ერთი დაჭერაა */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a
          href={LEGAL_PDF.files[locale]}
          download
          className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
        >
          <Download className="h-4 w-4" />
          {s.agreement.download}
        </a>
        <span className="text-xs text-muted">
          {s.agreement.version}: {LEGAL_PDF.updatedAt}
        </span>
      </div>

      {/* სარჩევი */}
      <nav className="mt-8 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">{s.agreement.contents}</h2>
        <ol className="mt-3 space-y-1.5">
          {ORDER.map((slug, index) => (
            <li key={slug}>
              <a href={`#${slug}`} className="text-sm text-accent hover:underline">
                {index + 1}. {t(LEGAL_DOCUMENTS[slug].title, locale)}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-10 space-y-12">
        {ORDER.map((slug, index) => {
          const document = LEGAL_DOCUMENTS[slug];
          return (
            <section key={slug} id={slug} className="scroll-mt-24">
              <h2 className="font-display text-xl text-ink lg:text-2xl">
                {index + 1}. {t(document.title, locale)}
              </h2>
              <p className="mt-3 text-base text-body">{t(document.intro, locale)}</p>

              <div className="mt-6 space-y-6">
                {document.sections.map((section, i) => (
                  <div key={i}>
                    <h3 className="text-base font-semibold text-ink">
                      {t(section.heading, locale)}
                    </h3>
                    <div className="mt-2 space-y-2.5">
                      {section.body.map((paragraph, j) => {
                        const text = t(paragraph, locale);
                        return (
                          <p
                            key={j}
                            className={`text-base text-body ${text.startsWith("•") ? "pl-1" : ""}`}
                          >
                            {text}
                          </p>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* ცალკე გვერდზე გადასვლა: იგივე ტექსტი, ცალკე მისამართით */}
              <Link
                href={`/${locale}/${slug}`}
                className="mt-4 inline-block text-sm font-medium text-accent hover:underline"
              >
                {t(document.title, locale)} →
              </Link>
            </section>
          );
        })}
      </div>

      <LegalRequisites locale={locale} settings={settings} />
    </article>
  );
}
