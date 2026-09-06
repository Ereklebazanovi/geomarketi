import { t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { LEGAL_UPDATED_AT } from "@/content/legal";
import type { Locale, SiteSettings } from "@/types";

/**
 * კომპანიის რეკვიზიტები იურიდიული დოკუმენტების ბოლოს.
 *
 * ცალკე კომპონენტია, რადგან ორ ადგილას ხატება: თითო დოკუმენტის გვერდზე
 * და სრული ხელშეკრულების გვერდზე. ბანკის განაცხადში ამ ბლოკის არსებობა
 * მოწმდება, ანუ ორივეგან ერთნაირი უნდა იყოს და არა „თითქმის ერთნაირი".
 *
 * ⚠ მონაცემები settings/general-იდან მოდის და არა ტექსტიდან.
 */
export default function LegalRequisites({
  locale,
  settings,
}: {
  locale: Locale;
  settings: SiteSettings;
}) {
  const s = strings(locale);

  return (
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
  );
}
