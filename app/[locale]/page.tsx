import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, PackageOpen, ShieldCheck, Truck, Wrench } from "lucide-react";
import { displayCase, isLocale, t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import {
  getCategories,
  getFeaturedProducts,
  getHomeSettings,
  getProducts,
} from "@/lib/server-data";
import ProductCard from "@/components/products/ProductCard";
import CatalogEmpty from "@/components/products/CatalogEmpty";
import HeroSlider from "@/components/home/HeroSlider";
import HeroSearch from "@/components/home/HeroSearch";
import { DEFAULT_LOCALE, LOCALES } from "@/types";

export const revalidate = 1800;

/**
 * ⚠ მთავარ გვერდს `generateMetadata` არ ჰქონდა და შედეგად canonical-იც
 * აკლდა და hreflang-იც: სამი ენის სამი მთავარი გვერდი ერთმანეთს არ
 * უკავშირდებოდა და Google-ისთვის დუბლიკატებად გამოიყურებოდა. დანარჩენ
 * გვერდებს (კატალოგი, კატეგორია, პროდუქტი) ეს თავიდანვე ჰქონდა.
 */
export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  return {
    title: { absolute: `Geo Marti | ${s.home.metaTitle}` },
    description: s.home.metaDescription,
    alternates: {
      canonical: `/${locale}`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])),
    },
    openGraph: {
      type: "website",
      url: `/${locale}`,
      siteName: "Geo Marti",
      title: `Geo Marti | ${s.home.metaTitle}`,
      description: s.home.metaDescription,
    },
  };
}

/** ტექსტები ui-strings-იდან მოდის — იკონები კი მხოლოდ აქ ცხოვრობს. */
const TRUST_ICONS = [ShieldCheck, Truck, Wrench] as const;

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  const [home, categories, featured, allProducts] = await Promise.all([
    getHomeSettings(),
    getCategories(),
    getFeaturedProducts(10),
    getProducts(),
  ]);

  /*
    ფასდაკლებული პროდუქტები ცალკე რიგად.
    `oldPrice` ველი და ბარათზე ფასდაკლების ნიშანი დიდი ხანია არსებობდა,
    მაგრამ მთავარ გვერდზე არსად გამოიყენებოდა — ანუ ყველაზე ძლიერი
    სავაჭრო არგუმენტი დამალული იყო.
  */
  const discounted = allProducts
    .filter((p) => p.price !== null && p.oldPrice != null && p.oldPrice > p.price)
    .slice(0, 10);

  /*
    ⚠ 2026-09-06: ფაუნდერის პირდაპირი თხოვნით მთავარ გვერდზე ყველა
    კატეგორია ჩანს და არა პირველი ათი. მანამდე ათი იყო, რადგან 19
    კატეგორია ოთხ რიგად იშლება და პროდუქტებს ქვემოთ წევს.

    ანუ ეს გაცნობიერებული გაცვლაა: აღმოჩენადობა ჯობია სიმოკლეს. როცა
    კატალოგი შეივსება და პროდუქტები რეალურად დადგება, ღირს ხელახლა
    შემოწმება — მაშინ პროდუქტების რიგის კატეგორიებზე ზემოთ აწევა
    სჯობს, ვიდრე კატეგორიების ისევ დამალვა.
  */

  // ძველი ერთფოტოიანი ველიც მუშაობს — თუ სლაიდები ჯერ არ ატვირთულა
  const heroSlides = home.heroSlides.length > 0
    ? home.heroSlides
    : home.heroImageUrl
      ? [home.heroImageUrl]
      : [];

  return (
    <>
      {/* ─── Hero ─── */}
      {heroSlides.length > 0 ? (
        <HeroSlider
          slides={heroSlides}
          title={displayCase(t(home.heroTitle, locale))}
          subtitle={t(home.heroSubtitle, locale)}
          ctaLabel={t(home.heroCtaLabel, locale) || s.catalog.title}
          ctaHref={home.heroCtaHref}
          locale={locale}
        />
      ) : (
        // ფოტოს გარეშე სლაიდერს აზრი არ აქვს — მაშინ უბრალო ტექსტური ბლოკია
        <section className="border-b border-border bg-surface">
          <div className="mx-auto max-w-7xl px-4 py-12">
            <h1 className="font-display max-w-2xl text-3xl leading-tight text-ink lg:text-4xl">
              {t(home.heroTitle, locale)}
            </h1>
            <p className="mt-4 max-w-lg text-base text-body">{t(home.heroSubtitle, locale)}</p>
            <Link
              href={`/${locale}${home.heroCtaHref}`}
              className="mt-6 inline-flex items-center gap-2 rounded-md bg-accent px-6 py-3 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
            >
              {t(home.heroCtaLabel, locale) || s.catalog.title}
              <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </section>
      )}

      {/*
        ─── ძებნა და ნდობა, ჰეროს ქვეშ ───
        ნდობის ბლოკი ადრე გვერდის ბოლოში იდგა, სადაც ვიზიტორთა უმცირესობა
        აღწევს. გარანტია, მიწოდება და სერვისი ყიდვის გადაწყვეტილების
        არგუმენტებია და პირველ ეკრანთან ახლოს უნდა იყოს.
      */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-4">
          <HeroSearch locale={locale} />

          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {[
              { title: s.home.warranty, text: s.home.warrantyText },
              { title: s.home.delivery, text: s.home.deliveryText },
              { title: s.home.service, text: s.home.serviceText },
            ].map(({ title, text }, index) => {
              const Icon = TRUST_ICONS[index];
              return (
                <li key={title} className="flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-accent" />
                  <span className="text-xs font-medium text-ink">{title}</span>
                  <span className="hidden text-xs text-muted sm:inline">{text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ─── ფასდაკლებები ─── */}
      {discounted.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-10">
          <div className="mb-5 flex items-baseline justify-between gap-3">
            <h2 className="font-display text-xl text-ink lg:text-2xl">{s.home.discounts}</h2>
            <Link
              href={`/${locale}/catalog`}
              className="text-sm font-medium text-accent hover:underline"
            >
              {s.catalog.allProducts}
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {discounted.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                locale={locale}
                priority={index < 5}
              />
            ))}
          </div>
        </section>
      )}

      {/* ─── კატეგორიები ─── */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-10">
          <div className="mb-5 flex items-baseline justify-between gap-3">
            {/*
              სათაური „პოპულარული"-დან „კატეგორიებზე" გადავიდა: ახლა ყველა
              ჩანს, ანუ შერჩევაზე მინიშნება ტყუილი იქნებოდა. ბმულიც აღარაა,
              რადგან „ყველა კატეგორია 19" იმას გულისხმობდა, რომ სხვაგან მეტია
            */}
            <h2 className="font-display text-xl text-ink lg:text-2xl">{s.nav.categories}</h2>
          </div>

          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  href={`/${locale}/category/${category.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-md border border-border bg-surface shadow-card transition-shadow hover:shadow-card-hover"
                >
                  <div className="relative aspect-4/3 bg-surface-alt">
                    {category.imageUrl ? (
                      <Image
                        src={category.imageUrl}
                        alt=""
                        fill
                        sizes="(max-width: 640px) 50vw, 20vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center text-muted">
                        <PackageOpen className="h-6 w-6" />
                      </span>
                    )}
                  </div>
                  <span className="p-3 text-sm text-ink transition-colors group-hover:text-accent">
                    {t(category.name, locale)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ─── გამორჩეული პროდუქტები ─── */}
      <section className="mx-auto max-w-7xl px-4 pb-10">
        <div className="mb-5 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-xl text-ink lg:text-2xl">{s.catalog.allProducts}</h2>
        </div>

        {featured.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {featured.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                locale={locale}
                priority={index < 5}
              />
            ))}
          </div>
        ) : (
          <CatalogEmpty locale={locale} />
        )}
      </section>

    </>
  );
}
