import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/site";
import { ChevronRight } from "lucide-react";
import { isLocale, t, truncateForMeta } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { getCategories, getCategoryBySlug, getProducts } from "@/lib/server-data";
import ProductGrid from "@/components/products/ProductGrid";
import { DEFAULT_LOCALE, LOCALES } from "@/types";

export const revalidate = 1800;

/** ყველა კატეგორია × სამი ენა build-ზე პრერენდერდება. */
export async function generateStaticParams() {
  const categories = await getCategories();
  return LOCALES.flatMap((locale) => categories.map((c) => ({ locale, slug: c.slug })));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/category/[slug]">): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const category = await getCategoryBySlug(slug);

  if (!category) return NOT_FOUND_METADATA;

  const name = t(category.name, locale);
  const description = t(category.description, locale);

  return {
    title: name,
    description: description ? truncateForMeta(description) : `${name} | Geo Marti`,
    alternates: {
      canonical: `/${locale}/category/${slug}`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/category/${slug}`])),
    },
    openGraph: {
      title: name,
      images: category.imageUrl ? [category.imageUrl] : undefined,
    },
  };
}

export default async function CategoryPage({ params }: PageProps<"/[locale]/category/[slug]">) {
  const { locale: raw, slug } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const [products, categories] = await Promise.all([
    getProducts({ categoryId: category.id }),
    getCategories(),
  ]);

  const name = t(category.name, locale);
  const description = t(category.description, locale);

  // BreadcrumbList — მთავარი → კატალოგი → კატეგორია
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: s.nav.home, item: `/${locale}` },
      { "@type": "ListItem", position: 2, name: s.catalog.title, item: `/${locale}/catalog` },
      { "@type": "ListItem", position: 3, name, item: `/${locale}/category/${slug}` },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <nav className="mb-4 flex items-center gap-1 text-xs text-muted">
        <Link href={`/${locale}`} className="transition-colors hover:text-accent">
          {s.nav.home}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={`/${locale}/catalog`} className="transition-colors hover:text-accent">
          {s.catalog.title}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-body">{name}</span>
      </nav>

      <header className="mb-6">
        <h1 className="font-display text-2xl text-ink lg:text-3xl">{name}</h1>
        {products.length > 0 && (
          <p className="mt-1 text-sm text-muted">
            {products.length} {s.catalog.productsCount}
          </p>
        )}
        {description && <p className="mt-3 max-w-3xl text-base text-body">{description}</p>}
      </header>
      <ProductGrid
          products={products}
          categories={categories}
          locale={locale}
          showCategoryFilter={false}
          scope="category"
        />
    </div>
  );
}
