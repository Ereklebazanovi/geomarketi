import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/site";
import { ChevronRight } from "lucide-react";
import { displayCase, isLocale, t, truncateForMeta } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { getCategories, getCategoryBySlug, getProducts } from "@/lib/server-data";
import ProductGrid from "@/components/products/ProductGrid";
import GridSkeleton from "@/components/products/GridSkeleton";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/types";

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

/**
 * კატეგორიის პროდუქტები ცალკე კომპონენტში, Suspense-ის უკან.
 *
 * ⚠ ეს გაყოფა მოხერხებულობისთვის არ არის, არამედ 404-ის სტატუსის კოდისთვის.
 * აქამდე ამ მარშრუტს `loading.tsx` ჰქონდა, ანუ პასუხი მაშინვე იწყებდა
 * დინებას 200-ით და `notFound()` კოდს ვეღარ ცვლიდა: არარსებული კატეგორია
 * 200-ს აბრუნებდა 404-ის შიგთავსით. ახლა კატეგორიის არსებობა მოწმდება
 * დინების დაწყებამდე, ხოლო ჩონჩხი მძიმე ნაწილს რჩება.
 *
 * იხ. node_modules/next/dist/docs/.../loading.md, „Status Codes“.
 */
async function CategoryProducts({ categoryId, locale }: { categoryId: string; locale: Locale }) {
  const s = strings(locale);
  const [products, categories] = await Promise.all([
    getProducts({ categoryId }),
    getCategories(),
  ]);

  return (
    <>
      {products.length > 0 && (
        <p className="mb-4 text-sm text-muted">
          {products.length} {s.catalog.productsCount}
        </p>
      )}
      <ProductGrid
        products={products}
        categories={categories}
        locale={locale}
        showCategoryFilter={false}
        scope="category"
      />
    </>
  );
}

export default async function CategoryPage({ params }: PageProps<"/[locale]/category/[slug]">) {
  const { locale: raw, slug } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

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
        <h1 className="font-display text-2xl text-ink lg:text-3xl">{displayCase(name)}</h1>
        {description && <p className="mt-3 max-w-3xl text-base text-body">{description}</p>}
      </header>

      {/* ჩონჩხი შიგთავსზე ნაკლებია: რაოდენობის ერთი ზოლი და ბადე */}
      <Suspense
        fallback={
          <>
            <span className="mb-4 block h-3.5 w-28 animate-pulse rounded-sm bg-surface-alt" />
            <GridSkeleton />
          </>
        }
      >
        <CategoryProducts categoryId={category.id} locale={locale} />
      </Suspense>
    </div>
  );
}
