import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import LegalRequisites from "@/components/layout/LegalRequisites";
import { type LegalDocument } from "@/content/legal";
import type { Locale, SiteSettings } from "@/types";

/**
 * იურიდიული დოკუმენტის საერთო შაბლონი.
 *
 * კომპანიის რეკვიზიტები settings-იდან ჩაისმის და არა ტექსტში — ბანკის
 * განაცხადისთვის ეს ბლოკი ყველა დოკუმენტზე ერთნაირი უნდა იყოს.
 */
export default function LegalPage({
  document,
  locale,
  settings,
}: {
  document: LegalDocument;
  locale: Locale;
  settings: SiteSettings;
}) {
  const s = strings(locale);

  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <nav className="mb-4 flex items-center gap-1 text-xs text-muted">
        <Link href={`/${locale}`} className="transition-colors hover:text-accent">
          {s.nav.home}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-body">{t(document.title, locale)}</span>
      </nav>

      <h1 className="font-display text-2xl text-ink lg:text-3xl">{t(document.title, locale)}</h1>
      <p className="mt-3 text-base text-body">{t(document.intro, locale)}</p>

      {/* ერთ გვერდზე შეკრებილი ვერსია: იურისტს და ბანკს ერთი ბმული სჭირდება */}
      <Link
        href={`/${locale}/agreement`}
        className="mt-3 inline-block text-sm font-medium text-accent hover:underline"
      >
        {s.footer.fullTerms} →
      </Link>

      <div className="mt-8 space-y-8">
        {document.sections.map((section, i) => (
          <section key={i}>
            <h2 className="text-lg font-semibold text-ink">{t(section.heading, locale)}</h2>
            <div className="mt-2 space-y-2.5">
              {section.body.map((paragraph, j) => {
                const text = t(paragraph, locale);
                const isBullet = text.startsWith("•");
                return (
                  <p
                    key={j}
                    className={`text-base text-body ${isBullet ? "pl-1" : ""}`}
                  >
                    {text}
                  </p>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <LegalRequisites locale={locale} settings={settings} />
    </article>
  );
}
