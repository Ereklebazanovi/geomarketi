import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Truck, Wrench } from "lucide-react";
import { isLocale, t, truncateForMeta } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { getSiteSettings } from "@/lib/server-data";
import { ABOUT_BLOCKS, ABOUT_INTRO } from "@/content/about";
import { DEFAULT_LOCALE, LOCALES } from "@/types";

export const revalidate = 1800;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/about">): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  return {
    title: s.nav.about,
    description: truncateForMeta(t(ABOUT_INTRO, locale)),
    alternates: {
      canonical: `/${locale}/about`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/about`])),
    },
  };
}

const ICONS = [ShieldCheck, Truck, Wrench] as const;

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);
  const settings = await getSiteSettings();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-2xl text-ink lg:text-3xl">{s.nav.about}</h1>
      <p className="mt-4 text-base text-body">{t(ABOUT_INTRO, locale)}</p>

      <div className="mt-10 space-y-8">
        {ABOUT_BLOCKS.map((block, i) => {
          const Icon = ICONS[i] ?? ShieldCheck;
          return (
            <section key={i} className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent-soft">
                <Icon className="h-5 w-5 text-accent" />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-ink">{t(block.heading, locale)}</h2>
                <p className="mt-2 text-base text-body">{t(block.body, locale)}</p>
              </div>
            </section>
          );
        })}
      </div>

      <section className="mt-10 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">{s.legal.companyDetails}</h2>
        <dl className="mt-3 space-y-1.5 text-sm text-body">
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
        </dl>
      </section>

      <Link
        href={`/${locale}/contact`}
        className="mt-8 inline-flex items-center gap-2 rounded-md bg-accent px-6 py-3 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
      >
        {s.nav.contact}
        <ArrowRight className="h-5 w-5" />
      </Link>
    </div>
  );
}
