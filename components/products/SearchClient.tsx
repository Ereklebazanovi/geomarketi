"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import ProductCard from "@/components/products/ProductCard";
import CatalogEmpty from "@/components/products/CatalogEmpty";
import { strings } from "@/lib/ui-strings";
import { t } from "@/lib/i18n";
import { MIN_QUERY_LENGTH, buildHaystack, matchesQuery } from "@/lib/search";
import type { Category, Locale, Product } from "@/types";

/**
 * ძებნა სამივე ენის დასახელებაზე, აღწერაზე, ბრენდზე, SKU-ზე და კატეგორიაზე.
 *
 * დამთხვევის ლოგიკა `lib/search.ts`-შია: ტრანსლიტერაცია და სინონიმები.
 * ანუ "samsung" და "სამსუნგი" ერთსა და იმავეს პოულობს, "fridge" კი
 * ქართულ "მაცივარს". ყველა სიტყვა უნდა დაკმაყოფილდეს, რომ "სარეცხი bosch"
 * ორივეს ითვალისწინებდეს.
 */
function productHaystack(product: Product, categoryName: string): string {
  return buildHaystack([
    product.title.ka,
    product.title.en,
    product.title.ru,
    product.description.ka,
    product.brand,
    product.sku,
    categoryName,
  ]);
}

export default function SearchClient({
  products,
  categories,
  locale,
}: {
  products: Product[];
  categories: Category[];
  locale: Locale;
}) {
  const s = strings(locale);
  const params = useSearchParams();
  const [term, setTerm] = useState(params.get("q") ?? "");

  const categoryNames = useMemo(
    () => new Map(categories.map((c) => [c.id, t(c.name, locale)])),
    [categories, locale],
  );

  /*
    საძებნი ტექსტი ერთხელ იგება და აკრეფისას აღარ გადაითვლება.
    400 პროდუქტზე ყოველ ასოზე ხელახლა აგება შესამჩნევ შეფერხებას მისცემდა.
  */
  const haystacks = useMemo(
    () =>
      new Map(
        products.map((p) => [p.id, productHaystack(p, categoryNames.get(p.categoryId) ?? "")]),
      ),
    [products, categoryNames],
  );

  const results = useMemo(() => {
    const q = term.trim();
    if (q.length < MIN_QUERY_LENGTH) return [];
    return products.filter((p) => matchesQuery(haystacks.get(p.id) ?? "", q));
  }, [products, term, haystacks]);

  const hasQuery = term.trim().length >= MIN_QUERY_LENGTH;

  /* ცარიელ კატალოგში საძებნი ველი მხოლოდ ცარიელ შედეგს დააბრუნებდა. */
  if (products.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="font-display mb-5 text-2xl text-ink lg:text-3xl">{s.nav.search}</h1>
        <CatalogEmpty locale={locale} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="font-display mb-5 text-2xl text-ink lg:text-3xl">{s.nav.search}</h1>

      <div className="relative mb-6 max-w-2xl">
        <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        {/*
          ⚠ `type="text"` და არა `type="search"`: Chrome-ი საძებნ ველს
          საკუთარ გასუფთავების ჯვარს უხატავს და ჩვენს ღილაკთან ერთად ორი
          ერთნაირი ჯვარი გამოდიოდა. ჩვენი ღილაკი დარჩა, რადგან ის ყველა
          ბრაუზერში ერთნაირად გამოიყურება (Firefox ნეიტივს საერთოდ არ ხატავს)
          და aria-label აქვს.
        */}
        <input
          type="text"
          autoFocus
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          // ნეიტივ ველს Escape თვითონ ასუფთავებდა — ეს ქცევა შენარჩუნებულია
          onKeyDown={(e) => e.key === "Escape" && setTerm("")}
          placeholder={s.catalog.searchPlaceholder}
          className="w-full rounded-md border border-border bg-surface py-3.5 pl-12 pr-11 text-base text-ink outline-none transition-colors focus:border-accent"
        />
        {term && (
          <button
            onClick={() => setTerm("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted transition-colors hover:text-ink"
            aria-label={s.catalog.clear}
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {!hasQuery ? (
        <p className="text-base text-muted">{s.catalog.searchHint}</p>
      ) : results.length > 0 ? (
        <>
          <p className="mb-4 text-sm text-muted">
            {s.catalog.found}: {results.length}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {results.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                locale={locale}
                priority={index < 5}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center">
          <p className="text-base text-body">{s.catalog.empty}</p>
          <p className="mt-1 text-sm text-muted">{s.catalog.emptyHint}</p>
        </div>
      )}
    </div>
  );
}
