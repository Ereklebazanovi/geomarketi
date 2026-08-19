import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { LEGAL_UPDATED_AT, type LegalDocument } from "@/content/legal";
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

      {/* რეკვიზიტები — ბანკის განაცხადში ამის არსებობა მოწმდება */}
      <footer className="mt-10 rounded-lg border border-border bg-surface p-5 text-sm text-body">
        <h2 className="text-sm font-semibold text-ink">{s.legal.companyDetails}</h2>
        <dl className="mt-3 space-y-1.5">
          <div className="flex gap-2">
            <dt className="text-muted">{s.legal.legalName}:</dt>
            <dd>{s.footer.legal}</dd>
          </div>
          {settings.address.ka && (
            <div className="flex gap-2">
              <dt className="text-muted">{s.legal.address}:</dt>
              <dd>{t(settings.address, locale)}</dd>
            </div>
          )}
          {settings.email && (
            <div className="flex gap-2">
              <dt className="text-muted">{s.legal.email}:</dt>
              <dd>
                <a href={`mailto:${settings.email}`} className="text-accent hover:underline">
                  {settings.email}
                </a>
              </dd>
            </div>
          )}
          {settings.phonePrimary && (
            <div className="flex gap-2">
              <dt className="text-muted">{s.legal.phone}:</dt>
              <dd>
                <a href={`tel:${settings.phonePrimary}`} className="text-accent hover:underline">
                  {settings.phonePrimary}
                </a>
              </dd>
            </div>
          )}
        </dl>
        <p className="mt-4 text-xs text-muted">
          {s.legal.updated}: {LEGAL_UPDATED_AT}
        </p>
      </footer>
    </article>
  );
}
