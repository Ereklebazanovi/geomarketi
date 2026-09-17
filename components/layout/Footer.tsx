import Image from "next/image";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import {
  FacebookIcon,
  InstagramIcon,
  TiktokIcon,
  YoutubeIcon,
} from "@/components/icons/SocialIcons";
import { t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import type { Category, Locale, SiteSettings } from "@/types";

/**
 * ფუთერი — ყველა კონტაქტი settings/general-იდან.
 *
 * §10.9: არცერთი მისამართი/ტელეფონი კოდში არ წერია. თუ ველი ცარიელია,
 * ბლოკი საერთოდ არ იხატება — ძველ პროექტში ასეთ ადგილას გატეხილი
 * "{settings.email}.com" ჩანდა.
 */
/**
 * ფუთერის ბმულებზე წინასწარი ჩატვირთვა გამორთულია — იგივე მიზეზი, რაც
 * `components/layout/Navbar.tsx`-ის `NO_PREFETCH`-ს აქვს: სტატიკურ
 * მარშრუტზე Next სრულ გვერდს იღებს (~30 KB თითო) და 12 ბმული სქროლისას
 * ხედში მოხვედრისთანავე იწყებს ჩამოტვირთვას.
 */
const NO_PREFETCH = false;

export default function Footer({
  categories,
  settings,
  locale,
}: {
  categories: Category[];
  settings: SiteSettings;
  locale: Locale;
}) {
  const s = strings(locale);
  const path = (p: string) => `/${locale}${p}`;
  const year = new Date().getFullYear();

  const socials = [
    { href: settings.facebook, icon: FacebookIcon, label: "Facebook" },
    { href: settings.instagram, icon: InstagramIcon, label: "Instagram" },
    { href: settings.tiktok, icon: TiktokIcon, label: "TikTok" },
    { href: settings.youtube, icon: YoutubeIcon, label: "YouTube" },
  ].filter((x) => x.href);

  return (
    /*
      ⚠ ფონი `surface-alt`-ია და არა `surface`, კიდე კი `border-strong`.

      ადრე ფუთერი სუფთა თეთრი იყო, გვერდის ფონი კი ღია ნაცრისფერი —
      კონტრასტი იმდენად სუსტი, რომ კალათის გვერდზე შიგთავსი და ფუთერი
      ერთმანეთში გადადიოდა და მყიდველს არ ესმოდა, სად მთავრდებოდა
      კალათა (2026-09-17, ცოცხალი ტესტი).
    */
    <footer className="mt-auto border-t-2 border-border-strong bg-surface-alt">
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="flex items-center gap-2">
              <Image src="/logo-icon.png" alt="" width={28} height={22} className="h-7 w-auto" />
              <span className="font-display text-lg tracking-wide text-ink">
                Geo<span className="text-accent">Marti</span>
              </span>
            </span>
            {settings.footerDescription.ka && (
              <p className="mt-3 text-sm text-body">{t(settings.footerDescription, locale)}</p>
            )}

            {socials.length > 0 && (
              <div className="mt-4 flex gap-2">
                {socials.map(({ href, icon: Icon, label }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="rounded-sm border border-border p-2 text-muted transition-colors hover:border-accent hover:text-accent"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ink">{s.nav.categories}</h2>
            <ul className="mt-3 space-y-2">
              {categories.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <Link
                    href={path(`/category/${c.slug}`)}
                    prefetch={NO_PREFETCH}
                    className="text-sm text-body transition-colors hover:text-accent"
                  >
                    {t(c.name, locale)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ink">{s.footer.info}</h2>
            <ul className="mt-3 space-y-2">
              {[
                { href: "/about", label: s.nav.about },
                { href: "/contact", label: s.nav.contact },
                { href: "/terms", label: s.footer.terms },
                { href: "/delivery", label: s.footer.delivery },
                { href: "/returns", label: s.footer.returns },
                { href: "/warranty", label: s.footer.warranty },
                { href: "/privacy", label: s.footer.privacy },
                { href: "/agreement", label: s.footer.fullTerms },
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={path(item.href)}
                    prefetch={NO_PREFETCH}
                    className="text-sm text-body transition-colors hover:text-accent"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ink">{s.nav.contact}</h2>
            <ul className="mt-3 space-y-2.5">
              {settings.phonePrimary && (
                <li>
                  <a
                    href={`tel:${settings.phonePrimary}`}
                    className="flex items-start gap-2 text-sm text-body transition-colors hover:text-accent"
                  >
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                    {settings.phonePrimary}
                  </a>
                </li>
              )}
              {settings.email && (
                <li>
                  <a
                    href={`mailto:${settings.email}`}
                    className="flex items-start gap-2 text-sm text-body transition-colors hover:text-accent"
                  >
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                    {settings.email}
                  </a>
                </li>
              )}
              {settings.address.ka && (
                <li className="flex items-start gap-2 text-sm text-body">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                  {t(settings.address, locale)}
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-border pt-5 text-xs text-muted">
          <p>
            © {year} Geo Marti · {s.footer.legal}
          </p>
        </div>
      </div>
    </footer>
  );
}
