import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { isLocale, t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { getSiteSettings } from "@/lib/server-data";
import { DEFAULT_LOCALE, LOCALES } from "@/types";

export const revalidate = 300;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/contact">): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  return {
    title: s.nav.contact,
    description: s.contact.subtitle,
    alternates: {
      canonical: `/${locale}/contact`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/contact`])),
    },
  };
}

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);
  const settings = await getSiteSettings();

  /*
    Organization JSON-LD სწორედ კონტაქტის გვერდზეა: აქ არის თავმოყრილი
    ყველა რეკვიზიტი, რომელსაც სქემა ითხოვს.
  */
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Geo Marti",
    legalName: s.footer.legal,
    url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://geomarti.ge",
    ...(settings.email ? { email: settings.email } : {}),
    ...(settings.phonePrimary ? { telephone: settings.phonePrimary } : {}),
    ...(settings.address.ka
      ? {
          address: {
            "@type": "PostalAddress",
            addressCountry: "GE",
            streetAddress: t(settings.address, locale),
          },
        }
      : {}),
    sameAs: [settings.facebook, settings.instagram, settings.youtube, settings.tiktok].filter(
      Boolean,
    ),
  };

  const items = [
    settings.phonePrimary && {
      icon: Phone,
      label: s.legal.phone,
      value: settings.phonePrimary,
      href: `tel:${settings.phonePrimary}`,
    },
    settings.email && {
      icon: Mail,
      label: s.legal.email,
      value: settings.email,
      href: `mailto:${settings.email}`,
    },
    settings.address.ka && {
      icon: MapPin,
      label: s.legal.address,
      value: t(settings.address, locale),
      href: "",
    },
    settings.workingHours.ka && {
      icon: Clock,
      label: s.contact.hours,
      value: t(settings.workingHours, locale),
      href: "",
    },
  ].filter(Boolean) as Array<{
    icon: typeof Phone;
    label: string;
    value: string;
    href: string;
  }>;

  const whatsapp = settings.phoneWhatsapp ? `https://wa.me/${settings.phoneWhatsapp}` : "";
  const viber = settings.phoneViber ? `viber://chat?number=%2B${settings.phoneViber}` : "";

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />

      <h1 className="font-display text-2xl text-ink lg:text-3xl">{s.nav.contact}</h1>
      <p className="mt-3 text-base text-body">{s.contact.subtitle}</p>

      {items.length > 0 ? (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {items.map((item) => {
            const Icon = item.icon;
            const content = (
              <>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent-soft">
                  <Icon className="h-5 w-5 text-accent" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs text-muted">{item.label}</span>
                  <span className="block text-base text-ink">{item.value}</span>
                </span>
              </>
            );

            return (
              <li key={item.label}>
                {item.href ? (
                  <a
                    href={item.href}
                    className="flex h-full items-center gap-3 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-accent"
                  >
                    {content}
                  </a>
                ) : (
                  <div className="flex h-full items-center gap-3 rounded-lg border border-border bg-surface p-4">
                    {content}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-8 rounded-lg border border-dashed border-border-strong bg-surface p-6 text-sm text-muted">
          {s.contact.noContacts}
        </p>
      )}

      {(whatsapp || viber) && (
        <div className="mt-6 flex flex-wrap gap-3">
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-md border border-border bg-surface px-5 py-3 text-sm font-medium text-body transition-colors hover:border-success hover:text-success"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
          )}
          {viber && (
            <a
              href={viber}
              className="flex items-center gap-2 rounded-md border border-border bg-surface px-5 py-3 text-sm font-medium text-body transition-colors hover:border-accent hover:text-accent"
            >
              <MessageCircle className="h-4 w-4" />
              Viber
            </a>
          )}
        </div>
      )}

      <section className="mt-10 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">{s.legal.companyDetails}</h2>
        <p className="mt-2 text-sm text-body">{s.footer.legal}</p>
      </section>
    </div>
  );
}
