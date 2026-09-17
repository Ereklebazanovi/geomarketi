"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Clock, LayoutGrid, Menu, Phone, Search, X } from "lucide-react";
import { useLocale } from "@/lib/locale-context";
import { strings } from "@/lib/ui-strings";
import { t } from "@/lib/i18n";
import SearchSuggest from "@/components/layout/SearchSuggest";
import CartLink from "@/components/cart/CartLink";
import { LOCALES, type Category, type Locale, type SiteSettings } from "@/types";

const LOCALE_LABEL: Record<Locale, string> = { ka: "ქარ", en: "ENG", ru: "РУС" };

/**
 * რამდენი კატეგორია ჩანს დესკტოპის რიგში.
 *
 * ⚠ 19-ვე ერთ რიგში არ ეტევა. ადრე ზოლი უბრალოდ იჭრებოდა და ბოლო
 * კატეგორიები უხილავი რჩებოდა. ექვსი უსაფრთხოდ ეტევა 1280px-ზეც, დანარჩენს
 * კი "ყველა კატეგორია" ხსნის — ჩუმი ჭრის ნაცვლად ცხადი შესასვლელი.
 */
const VISIBLE_ON_DESKTOP = 6;

/**
 * ნავიგაციის ბმულებზე წინასწარი ჩატვირთვა გამორთულია.
 *
 * ⚠ ჩვენი მარშრუტები სტატიკურია, სტატიკურზე კი Next-ის ნაგულისხმევი
 * „auto" **სრულ გვერდს და მის მონაცემებს** იღებს — თითო ბმული ~30 KB.
 * ნავიგაცია 19 კატეგორიას ხატავს და მობილურზე გასაქროლი რიგი მათგან
 * ბევრს ერთდროულად აქცევს ხედში: 2026-08-22-ის გაზომვით ეს გვერდზე
 * 69-100 KB იყო. ხარჯი ორმაგია — ტრაფიკიც და მთავარ ნაკადზე დამუშავებაც,
 * სწორედ მაშინ, როცა გვერდი ისედაც ჰიდრატაციითაა დაკავებული.
 *
 * ⚠ განსაკუთრებით ძვირია ძებნის ბმული: `/search` გვერდი მთელ კატალოგს
 * სერვერიდან იღებს, ანუ მისი payload პროდუქტების რაოდენობასთან ერთად
 * იზრდება. 77 პროდუქტზე 30 KB, 400-ზე გაცილებით მეტი — და ეს ყოველ
 * გვერდზე, სანამ ვიზიტორი ძებნას საერთოდ დააპირებდა.
 *
 * პროდუქტის ბარათებს prefetch შენარჩუნებული აქვს: ის მთავარი მოქმედებაა.
 */
const NO_PREFETCH = false;

/**
 * ნავიგაცია.
 *
 * მხოლოდ შუა ზოლია sticky — ზედა საკონტაქტო ზოლი და კატეგორიების რიგი
 * გადახვევისას ქრება. სამივე რომ წებოვანი იყოს, მობილურზე ეკრანის მესამედს
 * ნავიგაცია შეჭამდა.
 *
 * კატალოგის ჩამოსაშლელი mega-menu-ა ფოტოებით: 19 კატეგორიის უბრალო სია
 * წასაკითხად რთულია, ფოტო კი ცნობადობას აჩქარებს.
 */
export default function Navbar({
  categories,
  settings,
}: {
  categories: Category[];
  settings: SiteSettings;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const { locale, setLocale } = useLocale();
  const pathname = usePathname();
  const s = strings(locale);
  const megaRef = useRef<HTMLDivElement>(null);

  const path = (p: string) => `/${locale}${p}`;

  /**
   * მიმდინარე კატეგორია, რომ რიგში აღინიშნოს.
   * ადრე ვიზიტორი ვერ ხედავდა, რომელ კატეგორიაშია.
   */
  const activeSlug = pathname?.match(/\/category\/([^/?#]+)/)?.[1] ?? "";

  /*
    მობილურზე აქტიური კატეგორია რიგის შუაში მოგვყავს.

    ⚠ ამის გარეშე ტელევიზორების გვერდზე რიგი "მობილური ტელეფონებით" იწყებოდა
    და აქტიური ჩიპი ეკრანს მიღმა, კიდის მილევის ქვეშ რჩებოდა — ვიზიტორი
    ვერ ხედავდა სად იმყოფება.
  */
  const stripRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!activeSlug) return;
    const el = stripRef.current?.querySelector('[aria-current="page"]');
    el?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [activeSlug]);

  // გარეთ დაჭერაზე mega-menu იხურება — hover მარტო touch-ზე არ მუშაობს
  useEffect(() => {
    if (!megaOpen) return;
    function onClick(e: MouseEvent) {
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) setMegaOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [megaOpen]);

  return (
    <header>
      {/* ── ზედა საკონტაქტო ზოლი ── */}
      <div className="bg-ink text-white">
        <div className="mx-auto flex h-9 max-w-7xl items-center gap-5 px-4">
          {settings.phonePrimary && (
            <a
              href={`tel:${settings.phonePrimary}`}
              className="flex items-center gap-1.5 text-2xs font-medium transition-opacity hover:opacity-75"
            >
              <Phone className="h-3.5 w-3.5 text-accent" />
              {settings.phonePrimary}
            </a>
          )}
          {settings.workingHours.ka && (
            <span className="hidden items-center gap-1.5 text-2xs text-white/60 sm:flex">
              <Clock className="h-3.5 w-3.5" />
              {t(settings.workingHours, locale)}
            </span>
          )}

          <div className="ml-auto flex items-center gap-0.5">
            {LOCALES.map((l) => (
              <button
                key={l}
                onClick={() => setLocale(l)}
                className={`rounded-sm px-2 py-1 text-2xs font-medium transition-colors ${
                  l === locale ? "bg-accent text-accent-ink" : "text-white/60 hover:text-white"
                }`}
              >
                {LOCALE_LABEL[l]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── მთავარი ზოლი (sticky) ── */}
      <div className="sticky top-0 z-40 border-b border-border bg-surface shadow-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 lg:h-18">
          <button
            onClick={() => setMenuOpen(true)}
            className="-ml-1 rounded-md p-2 text-body transition-colors hover:bg-surface-alt hover:text-ink lg:hidden"
            aria-label={s.nav.menu}
          >
            <Menu className="h-6 w-6" />
          </button>

          <Link href={path("")} className="flex shrink-0 items-center gap-2">
            <Image src="/logo-icon.png" alt="" width={36} height={28} className="h-9 w-auto" priority />
            <span className="flex items-baseline gap-1">
              <span className="font-display text-2xl leading-none tracking-wide text-ink">Geo</span>
              <span className="font-display text-2xl leading-none tracking-wide text-accent">
                Marti
              </span>
            </span>
          </Link>

          {/* კატალოგი + mega-menu */}
          <div className="relative ml-5 hidden lg:block" ref={megaRef}>
            <button
              onClick={() => setMegaOpen((v) => !v)}
              className="flex items-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
              aria-expanded={megaOpen}
            >
              <LayoutGrid className="h-4 w-4" />
              {s.nav.catalog}
              <ChevronDown
                className={`h-4 w-4 transition-transform ${megaOpen ? "rotate-180" : ""}`}
              />
            </button>

            {megaOpen && categories.length > 0 && (
              <div className="absolute left-0 top-full mt-2 w-[46rem] rounded-lg border border-border bg-surface p-3 shadow-card-hover">
                <ul className="grid grid-cols-3 gap-1">
                  {categories.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={path(`/category/${c.slug}`)}
                        prefetch={NO_PREFETCH}
                        onClick={() => setMegaOpen(false)}
                        className="flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-accent-soft"
                      >
                        <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-surface-alt">
                          {c.imageUrl && (
                            <Image
                              src={c.imageUrl}
                              alt=""
                              fill
                              sizes="40px"
                              className="object-cover"
                            />
                          )}
                        </span>
                        <span className="text-xs text-body">{t(c.name, locale)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* ძებნა ცოცხალი მინიშნებებით */}
          <SearchSuggest locale={locale} />

          <Link
            href={path("/search")}
            prefetch={NO_PREFETCH}
            className="ml-auto rounded-md p-2 text-body transition-colors hover:bg-surface-alt hover:text-ink lg:hidden"
            aria-label={s.nav.search}
          >
            <Search className="h-6 w-6" />
          </Link>

          {/*
            ⚠ კალათის გამოწერა განზრახ ცალკე კომპონენტშია: აქ დაძახებული
            `useCart()` კალათის ყოველ ცვლილებაზე მთელ ნავიგაციას ხელახლა
            დახატავდა.
          */}
          <CartLink locale={locale} />
        </div>
      </div>

      {/* ── კატეგორიების რიგი ── */}
      {categories.length > 0 && (
        <nav className="border-b border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4">
            {/*
              დესკტოპი: 19 კატეგორია ერთ რიგში არ ეტევა და ადრე ჩუმად იჭრებოდა —
              ბოლო კატეგორიები უბრალოდ არ ჩანდა და მინიშნებაც არ იყო. ახლა
              ცხადად ვაჩვენებთ პირველებს და დანარჩენს mega-menu ხსნის.
            */}
            <ul className="hidden items-center gap-1 py-1.5 lg:flex">
              {categories.slice(0, VISIBLE_ON_DESKTOP).map((c) => (
                <li key={c.id} className="shrink-0">
                  <Link
                    href={path(`/category/${c.slug}`)}
                    prefetch={NO_PREFETCH}
                    aria-current={activeSlug === c.slug ? "page" : undefined}
                    className={`block whitespace-nowrap rounded-md px-3 py-2 text-xs transition-colors ${
                      activeSlug === c.slug
                        ? "bg-accent-soft font-medium text-accent"
                        : "text-body hover:bg-accent-soft hover:text-accent"
                    }`}
                  >
                    {t(c.name, locale)}
                  </Link>
                </li>
              ))}

              {categories.length > VISIBLE_ON_DESKTOP && (
                <li className="ml-auto shrink-0">
                  <button
                    onClick={() => setMegaOpen(true)}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
                  >
                    {s.nav.allCategories}
                    <span className="text-muted">{categories.length}</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </li>
              )}
            </ul>

            {/*
              მობილური: გასაქროლი რიგი დარჩა, მაგრამ ახლა ჩანს, რომ გასაქროლია —
              მარჯვნივ გადასვლის მინიშნება და ბოლოში "ყველა" ჩიპი, რომელიც
              სრულ სიას ხსნის. `-mx-4 px-4` საზღვრებამდე ატარებს რიგს, რომ
              ბოლო ელემენტი კიდეზე არ მიეკროს.
            */}
            <div className="relative lg:hidden">
              <ul ref={stripRef} className="-mx-4 flex gap-1 overflow-x-auto px-4 py-1.5 scrollbar-none">
                {categories.map((c) => (
                  <li key={c.id} className="shrink-0">
                    <Link
                      href={path(`/category/${c.slug}`)}
                      prefetch={NO_PREFETCH}
                      aria-current={activeSlug === c.slug ? "page" : undefined}
                      className={`block whitespace-nowrap rounded-md px-3 py-2 text-xs transition-colors ${
                        activeSlug === c.slug
                          ? "bg-accent-soft font-medium text-accent"
                          : "text-body hover:bg-accent-soft hover:text-accent"
                      }`}
                    >
                      {t(c.name, locale)}
                    </Link>
                  </li>
                ))}
                <li className="shrink-0">
                  <button
                    onClick={() => setMenuOpen(true)}
                    className="whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium text-accent"
                  >
                    {s.nav.allCategories}
                  </button>
                </li>
              </ul>
              {/* კიდის მილევა: ვიზუალური ნიშანი, რომ რიგი გრძელდება */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-surface to-transparent"
              />
            </div>
          </div>
        </nav>
      )}

      {/* ── მობილური მენიუ ── */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-80 max-w-[85%] flex-col bg-surface">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
              <span className="flex items-center gap-2">
                <Image src="/logo-icon.png" alt="" width={32} height={25} className="h-8 w-auto" />
                <span className="font-display text-xl text-ink">
                  Geo<span className="text-accent">Marti</span>
                </span>
              </span>
              <button
                onClick={() => setMenuOpen(false)}
                className="rounded-md p-2 text-muted transition-colors hover:text-ink"
                aria-label={s.nav.close}
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3">
              <Link
                href={path("/catalog")}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-md bg-accent px-3 py-3 text-sm font-medium text-accent-ink"
              >
                <LayoutGrid className="h-4 w-4" />
                {s.nav.catalog}
              </Link>

              <p className="px-3 pb-1 pt-4 text-2xs uppercase tracking-widest text-muted">
                {s.nav.categories}
              </p>
              {categories.map((c) => (
                <Link
                  key={c.id}
                  href={path(`/category/${c.slug}`)}
                  prefetch={NO_PREFETCH}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-surface-alt"
                >
                  <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md bg-surface-alt">
                    {c.imageUrl && (
                      <Image src={c.imageUrl} alt="" fill sizes="36px" className="object-cover" />
                    )}
                  </span>
                  <span className="text-sm text-body">{t(c.name, locale)}</span>
                </Link>
              ))}

              <div className="mt-4 border-t border-border pt-3">
                {[
                  { href: "/about", label: s.nav.about },
                  { href: "/contact", label: s.nav.contact },
                  { href: "/blog", label: s.nav.blog },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={path(item.href)}
                    prefetch={NO_PREFETCH}
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-md px-3 py-2.5 text-sm text-body transition-colors hover:bg-surface-alt hover:text-ink"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </nav>

            {settings.phonePrimary && (
              <a
                href={`tel:${settings.phonePrimary}`}
                className="flex shrink-0 items-center gap-2 border-t border-border p-4 text-sm font-medium text-accent"
              >
                <Phone className="h-4 w-4" />
                {settings.phonePrimary}
              </a>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
