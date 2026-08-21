"use client";

import { useMemo, useState } from "react";
import { PackageOpen, SlidersHorizontal, X } from "lucide-react";
import ProductCard from "@/components/products/ProductCard";
import { strings } from "@/lib/ui-strings";
import { t } from "@/lib/i18n";
import type { Category, Locale, Product } from "@/types";

type SortKey = "newest" | "priceAsc" | "priceDesc";

/**
 * ფილტრებიანი ბადე.
 *
 * ფილტრაცია კლიენტზეა და არა სერვერზე: კატალოგი ~400 პროდუქტია, ერთხელ
 * მოდის ISR-ით და შემდეგ ფილტრი მყისიერია — ყოველ დაჭერაზე ახალი მოთხოვნა
 * და Firestore-ის კომპოზიტური ინდექსები არ გვჭირდება.
 */
export default function ProductGrid({
  products,
  categories,
  locale,
  showCategoryFilter = true,
}: {
  products: Product[];
  categories: Category[];
  locale: Locale;
  showCategoryFilter?: boolean;
}) {
  const s = strings(locale);

  const [categoryId, setCategoryId] = useState("");
  const [brand, setBrand] = useState("");
  const [priceFrom, setPriceFrom] = useState("");
  const [priceTo, setPriceTo] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>("newest");
  const [panelOpen, setPanelOpen] = useState(false);

  const brands = useMemo(
    () =>
      Array.from(new Set(products.map((p) => p.brand).filter((b): b is string => Boolean(b))))
        .sort((a, b) => a.localeCompare(b)),
    [products],
  );

  const visible = useMemo(() => {
    const from = Number(priceFrom) || 0;
    const to = Number(priceTo) || Infinity;

    const filtered = products.filter((p) => {
      if (categoryId && p.categoryId !== categoryId) return false;
      if (brand && p.brand !== brand) return false;
      if (inStockOnly && !p.inStock) return false;
      // შეთანხმებით ფასის მქონე პროდუქტს ფასის ფილტრი არ ეხება
      if ((priceFrom || priceTo) && p.price !== null) {
        if (p.price < from || p.price > to) return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (sort === "priceAsc") return (a.price ?? Infinity) - (b.price ?? Infinity);
      if (sort === "priceDesc") return (b.price ?? -Infinity) - (a.price ?? -Infinity);
      return b.createdAt - a.createdAt;
    });
  }, [products, categoryId, brand, priceFrom, priceTo, inStockOnly, sort]);

  const activeCount = [categoryId, brand, priceFrom, priceTo, inStockOnly ? "1" : ""].filter(
    Boolean,
  ).length;

  function clearAll() {
    setCategoryId("");
    setBrand("");
    setPriceFrom("");
    setPriceTo("");
    setInStockOnly(false);
  }

  const fieldClass =
    "w-full rounded-md border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-accent";

  const filterPanel = (
    <div className="space-y-5">
      {showCategoryFilter && categories.length > 0 && (
        <div>
          <label htmlFor="f-category" className="mb-1.5 block text-sm font-medium text-ink">
            {s.catalog.title}
          </label>
          <select
            id="f-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={fieldClass}
          >
            <option value="">{s.catalog.allProducts}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {t(c.name, locale)}
              </option>
            ))}
          </select>
        </div>
      )}

      {brands.length > 0 && (
        <div>
          <label htmlFor="f-brand" className="mb-1.5 block text-sm font-medium text-ink">
            {s.catalog.brand}
          </label>
          <select
            id="f-brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className={fieldClass}
          >
            <option value="">{s.catalog.allBrands}</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <span className="mb-1.5 block text-sm font-medium text-ink">{s.catalog.priceRange}</span>
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={priceFrom}
            onChange={(e) => setPriceFrom(e.target.value)}
            placeholder={s.catalog.from}
            className={fieldClass}
            aria-label={s.catalog.from}
          />
          <span className="text-muted">—</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={priceTo}
            onChange={(e) => setPriceTo(e.target.value)}
            placeholder={s.catalog.to}
            className={fieldClass}
            aria-label={s.catalog.to}
          />
        </div>
      </div>

      <label className="flex items-center gap-2.5">
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) => setInStockOnly(e.target.checked)}
          className="h-4 w-4 accent-accent"
        />
        <span className="text-sm text-ink">{s.catalog.inStockOnly}</span>
      </label>

      {activeCount > 0 && (
        <button
          onClick={clearAll}
          className="text-sm font-medium text-accent transition-colors hover:underline"
        >
          {s.catalog.clear}
        </button>
      )}
    </div>
  );

  return (
    <div className="lg:flex lg:gap-8">
      {/* დესკტოპის გვერდითი ფილტრი */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-24 rounded-lg border border-border bg-surface p-5">
          <h2 className="mb-4 text-sm font-semibold text-ink">{s.catalog.filters}</h2>
          {filterPanel}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="mb-4 flex items-center gap-3">
          <button
            onClick={() => setPanelOpen(true)}
            className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2.5 text-sm font-medium text-body transition-colors hover:border-accent hover:text-accent lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {s.catalog.filters}
            {activeCount > 0 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-2xs text-accent-ink">
                {activeCount}
              </span>
            )}
          </button>

          <span className="whitespace-nowrap text-sm text-muted">
            {s.catalog.found}: {visible.length}
          </span>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="ml-auto rounded-md border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-accent"
            aria-label={s.catalog.sort}
          >
            <option value="newest">{s.catalog.sortNewest}</option>
            <option value="priceAsc">{s.catalog.sortPriceAsc}</option>
            <option value="priceDesc">{s.catalog.sortPriceDesc}</option>
          </select>
        </div>

        {visible.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visible.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                locale={locale}
                priority={index < 4}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center">
            <PackageOpen className="mx-auto h-7 w-7 text-muted" />
            <p className="mt-3 text-sm text-body">{s.catalog.empty}</p>
            <p className="mt-1 text-sm text-muted">{s.catalog.emptyHint}</p>
          </div>
        )}
      </div>

      {/* მობილური ფილტრის ფანჯარა */}
      {panelOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setPanelOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-lg bg-surface p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink">{s.catalog.filters}</h2>
              <button
                onClick={() => setPanelOpen(false)}
                className="rounded-md p-2 text-muted transition-colors hover:text-ink"
                aria-label={s.nav.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {filterPanel}

            <button
              onClick={() => setPanelOpen(false)}
              className="mt-6 w-full rounded-md bg-accent px-4 py-3 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
            >
              {s.catalog.found}: {visible.length}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
