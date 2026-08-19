import type { Metadata } from "next";
import { Suspense } from "react";
import { isLocale } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { getCategories, getProducts } from "@/lib/server-data";
import SearchClient from "@/components/products/SearchClient";
import { DEFAULT_LOCALE, LOCALES } from "@/types";

export const revalidate = 1800;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/search">): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  return {
    title: s.nav.search,
    description: s.catalog.searchHint,
    // ძებნის შედეგები ინდექსაციას არ ექვემდებარება
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ params }: PageProps<"/[locale]/search">) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;

  /*
    სრული სია ერთხელ მოდის (ISR-ით ქეშირებული) და ძებნა ბრაუზერში ხდება —
    ასე შედეგი აკრეფისთანავე ჩნდება, სერვერზე მიმართვის გარეშე.
  */
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const s = strings(locale);

  /*
    SearchClient `useSearchParams()`-ს იყენებს (?q=... navbar-იდან), რაც
    სტატიკურ პრერენდერზე Suspense-ის საზღვარს მოითხოვს — მის გარეშე build
    ვარდება. გვერდის კარკასი სტატიკური რჩება, მხოლოდ ეს ნაწილი ელოდება URL-ს.
  */
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8">
          <h1 className="font-display mb-5 text-2xl text-ink lg:text-3xl">{s.nav.search}</h1>
          <p className="text-base text-muted">{s.common.loading}</p>
        </div>
      }
    >
      <SearchClient products={products} categories={categories} locale={locale} />
    </Suspense>
  );
}
