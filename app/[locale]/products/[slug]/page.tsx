import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/lib/site";
import { ChevronRight } from "lucide-react";
import { isLocale, t, truncateForMeta } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import {
  getCategoryBySlug,
  getInstallmentTerms,
  getProductBySlug,
  getProducts,
  getSiteSettings,
} from "@/lib/server-data";
import ProductDetailClient from "@/components/products/ProductDetailClient";
import ProductCard from "@/components/products/ProductCard";
import SpecSheet from "@/components/products/SpecSheet";
import { isSpecSheet, parseSpecSheet } from "@/lib/spec-sheet";
import { DEFAULT_LOCALE, LOCALES, type Locale, type Product } from "@/types";

export const revalidate = 1800;

/** ბადე ხუთსვეტიანია (`lg:grid-cols-5`), ანუ სავსე რიგი ზუსტად ხუთი ბარათია. */
const SIMILAR_COUNT = 5;

/**
 * „მსგავსი პროდუქტები“: ჯერ იმავე კატეგორიიდან, მერე იმავე ბრენდით,
 * ბოლოს საერთო კატალოგიდან.
 *
 * ⚠ რატომ: ბლოკი მხოლოდ კატეგორიიდან ივსებოდა, კატალოგში კი ცხრა
 * კატეგორიიდან ორში თითო პროდუქტია და ორში ორ-ორი. შედეგად ხუთსვეტიან
 * ბადეში ერთი ბარათი ეკიდა, ან სექცია საერთოდ ცარიელი რჩებოდა.
 *
 * ⚠ ახალი წამკითხავი ფუნქცია აქ არ ჩნდება: ორივე გამოძახება
 * `lib/server-data.ts`-ის დამახსოვრებულ ფუნქციებზე გადის. სრული კატალოგი
 * მაშინ იკითხება, როცა კატეგორია ბადეს ვერ ავსებს, და ის იმავე
 * `products:all` ჩანაწერს იყენებს, რომელსაც კატალოგის გვერდი.
 *
 * ⚠ ბრენდი რეგისტრის სხვაობით ბაზაშია: „Vestel" და „VESTEL", „Hyundai" და
 * „HYUNDAI" ერთი და იგივე ბრენდია, ამიტომ შედარება რეგისტრის გარეშეა.
 */
async function getSimilarProducts(product: Product): Promise<Product[]> {
  const picked: Product[] = [];
  const seen = new Set([product.id]);

  function add(candidates: Product[]) {
    for (const candidate of candidates) {
      if (picked.length >= SIMILAR_COUNT) return;
      if (seen.has(candidate.id)) continue;
      seen.add(candidate.id);
      picked.push(candidate);
    }
  }

  add(await getProducts({ categoryId: product.categoryId }));

  if (picked.length < SIMILAR_COUNT) {
    const all = await getProducts();
    const brand = product.brand?.trim().toLowerCase();
    if (brand) {
      add(all.filter((p) => p.brand?.trim().toLowerCase() === brand));
    }
    add(all);
  }

  return picked;
}

/**
 * აღწერის ბლოკი: ან მახასიათებლების ცხრილი, ან ჩვეულებრივი ტექსტი.
 *
 * ⚠ პრაქტიკა ასეთია: პანელს მახასიათებლების ცალკე ველი აქვს, ტექსტი კი
 * მომწოდებლის საიტიდან პირდაპირ აღწერაში ისმება (2026-09-06: 34 პროდუქტიდან
 * ცხრილს არც ერთი არ იყენებდა, 30-ს კი აღწერა სიის სახით ჰქონდა).
 * ასეთი ტექსტი აქამდე ერთ სვეტად, ხაზ-ხაზ იხატებოდა.
 *
 * მონაცემი არ იცვლება: ეს მხოლოდ გამოტანაა. თუ ტექსტი სიას არ ჰგავს,
 * ისევ ჩვეულებრივ აბზაცად რჩება.
 */
function DescriptionSection({
  description,
  locale,
  hasSpecs,
}: {
  description: string;
  locale: Locale;
  hasSpecs: boolean;
}) {
  const s = strings(locale);
  const blocks = parseSpecSheet(description);
  const structured = isSpecSheet(blocks);

  return (
    <section className="mt-10 max-w-3xl">
      {/* ორი „მახასიათებლები" ერთ გვერდზე რომ არ გამოჩნდეს */}
      <h2 className="text-lg font-semibold text-ink">
        {structured && !hasSpecs ? s.product.specs : s.product.description}
      </h2>

      {structured ? (
        <div className="mt-3">
          <SpecSheet blocks={blocks} />
        </div>
      ) : (
        <div className="mt-3 whitespace-pre-line text-base text-body">{description}</div>
      )}
    </section>
  );
}

/**
 * პროდუქტები build-ზე არ პრერენდერდება: 400 პროდუქტი × 3 ენა = 1200 გვერდი,
 * რაც build-ს ურჩევნია პირველ მოთხოვნაზე გენერირება და შემდეგ ქეშირება.
 * ISR ამას თავად აკეთებს.
 */
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/products/[slug]">): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const product = await getProductBySlug(slug);

  if (!product) return NOT_FOUND_METADATA;

  const title = t(product.title, locale);
  const description = t(product.description, locale);

  return {
    title,
    // §10.8: სიტყვის მთლიანობით ~155 სიმბოლომდე
    description: description ? truncateForMeta(description) : title,
    alternates: {
      canonical: `/${locale}/products/${slug}`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/products/${slug}`])),
    },
    openGraph: {
      title,
      description: description ? truncateForMeta(description) : title,
      images: product.images.length > 0 ? [product.images[0]] : undefined,
      type: "website",
    },
  };
}

export default async function ProductPage({ params }: PageProps<"/[locale]/products/[slug]">) {
  const { locale: raw, slug } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  const product = await getProductBySlug(slug);
  if (!product) notFound();

  /*
    ⚠ განვადების პირობები აქვე იკითხება და არა კლიენტში: გვერდი ISR-ზეა
    (`revalidate = 1800`) და წაკითხვა დამახსოვრებულია, ანუ ეს ციფრები
    ვიზიტორს დამატებით ზარს არ უჯდება. checkout-ზე იგივე მონაცემი
    ცალკე იკითხება, რადგან იქ გვერდი დინამიურია.
  */
  const [category, settings, installment] = await Promise.all([
    getCategoryBySlug(product.categoryId),
    getSiteSettings(),
    getInstallmentTerms(),
  ]);

  const similar = await getSimilarProducts(product);

  const title = t(product.title, locale);
  const description = t(product.description, locale);
  const categoryName = category ? t(category.name, locale) : "";

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: title,
    description: description || title,
    image: product.images,
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
    ...(product.sku ? { sku: product.sku } : {}),
    offers: {
      "@type": "Offer",
      priceCurrency: "GEL",
      ...(product.price !== null ? { price: product.price } : {}),
      availability: product.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: s.nav.home, item: `/${locale}` },
      { "@type": "ListItem", position: 2, name: s.catalog.title, item: `/${locale}/catalog` },
      ...(category
        ? [
            {
              "@type": "ListItem",
              position: 3,
              name: categoryName,
              item: `/${locale}/category/${category.slug}`,
            },
          ]
        : []),
      {
        "@type": "ListItem",
        position: category ? 4 : 3,
        name: title,
        item: `/${locale}/products/${slug}`,
      },
    ],
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <nav className="mb-5 flex flex-wrap items-center gap-1 text-xs text-muted">
        <Link href={`/${locale}`} className="transition-colors hover:text-accent">
          {s.nav.home}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <Link href={`/${locale}/catalog`} className="transition-colors hover:text-accent">
          {s.catalog.title}
        </Link>
        {category && (
          <>
            <ChevronRight className="h-3 w-3" />
            <Link
              href={`/${locale}/category/${category.slug}`}
              className="transition-colors hover:text-accent"
            >
              {categoryName}
            </Link>
          </>
        )}
      </nav>

      <ProductDetailClient
        product={product}
        locale={locale}
        purchaseMode={category?.purchaseMode ?? "quote"}
        settings={settings}
        installment={installment}
      />

      {description && (
        <DescriptionSection
          description={description}
          locale={locale}
          hasSpecs={Boolean(product.specs?.length)}
        />
      )}

      {/*
        ნახევრად ცარიელი რიგი უფრო ცუდად გამოიყურება, ვიდრე სექციის არარსებობა:
        ბლოკი ან სავსეა, ან საერთოდ არ ჩანს.
      */}
      {similar.length === SIMILAR_COUNT && (
        <section className="mt-12">
          <h2 className="font-display mb-4 text-xl text-ink">{s.product.similar}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {similar.map((p) => (
              <ProductCard key={p.id} product={p} locale={locale} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
