import type { Metadata } from "next";
import { isLocale } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { getCategories, getProducts } from "@/lib/server-data";
import ProductGrid from "@/components/products/ProductGrid";
import { DEFAULT_LOCALE, LOCALES } from "@/types";

export const revalidate = 1800;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/catalog">): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  return {
    title: s.catalog.title,
    description: s.catalog.allProducts,
    alternates: {
      canonical: `/${locale}/catalog`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/catalog`])),
    },
  };
}

export default async function CatalogPage({ params }: PageProps<"/[locale]/catalog">) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  const [products, categories] = await Promise.all([getProducts(), getCategories()]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="font-display mb-6 text-2xl text-ink lg:text-3xl">{s.catalog.title}</h1>
      <ProductGrid products={products} categories={categories} locale={locale} />
    </div>
  );
}
