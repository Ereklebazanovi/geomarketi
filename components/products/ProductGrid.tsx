"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PackageOpen, SlidersHorizontal, X } from "lucide-react";
import ProductCard from "@/components/products/ProductCard";
import FilterList, { type FilterOption } from "@/components/products/FilterList";
import CatalogEmpty from "@/components/products/CatalogEmpty";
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
 *
 * მდგომარეობა URL-შია და არა მხოლოდ მეხსიერებაში: ადრე გაფილტრული ხედი ვერ
 * გაზიარდებოდა, გვერდის განახლებით იკარგებოდა და რეკლამიდან პირდაპირ
 * "კონდიციონერები 1000 ლარამდე"-ზე შემოყვანა შეუძლებელი იყო.
 *
 * ⚠ URL-ს `window.location` კითხულობს და არა `useSearchParams()`.
 * მიზეზი SEO-ა: `useSearchParams()` Suspense-ს ითხოვს, Suspense-ის უკან
 * მოქცეული ხე კი სტატიკურ HTML-ში აღარ ხვდება — სერვერი მხოლოდ ჩანაცვლებას
 * აგზავნიდა და კატალოგის გვერდზე არც ერთი პროდუქტი აღარ იყო კოდში.
 * მაღაზიისთვის, რომლის აზრიც ინდექსირებაა, ეს დაუშვებელია.
 *
 * ფასი: გაზიარებულ ფილტრიან ბმულზე შესვლისას ერთი კადრით სრული სია ჩანს,
 * მერე ფილტრი ედება. სანაცვლოდ სერვერის HTML სრულია და გვერდი სტატიკურად
 * პრერენდერდება (ბაზის დამატებითი წაკითხვების გარეშე).
 */

type Filters = {
  categoryId: string;
  brand: string;
  priceFrom: string;
  priceTo: string;
  inStockOnly: boolean;
  sort: SortKey;
};

const EMPTY: Filters = {
  categoryId: "",
  brand: "",
  priceFrom: "",
  priceTo: "",
  inStockOnly: false,
  sort: "newest",
};

function fromSearch(search: string): Filters {
  const p = new URLSearchParams(search);
  const sort = p.get("sort");
  return {
    categoryId: p.get("category") ?? "",
    brand: p.get("brand") ?? "",
    priceFrom: p.get("min") ?? "",
    priceTo: p.get("max") ?? "",
    inStockOnly: p.get("stock") === "1",
    sort: sort === "priceAsc" || sort === "priceDesc" ? sort : "newest",
  };
}


/** ფილტრები URL-ის მოთხოვნის ნაწილად. ნაგულისხმევი მნიშვნელობა არ იწერება. */
function toSearch(f: Filters): string {
  const p = new URLSearchParams();
  if (f.categoryId) p.set("category", f.categoryId);
  if (f.brand) p.set("brand", f.brand);
  if (f.priceFrom) p.set("min", f.priceFrom);
  if (f.priceTo) p.set("max", f.priceTo);
  if (f.inStockOnly) p.set("stock", "1");
  if (f.sort !== "newest") p.set("sort", f.sort);
  return p.toString();
}

export default function ProductGrid({
  products,
  categories,
  locale,
  showCategoryFilter = true,
  scope = "catalog",
}: {
  products: Product[];
  categories: Category[];
  locale: Locale;
  showCategoryFilter?: boolean;
  scope?: "catalog" | "category";
}) {
  const s = strings(locale);
  const [panelOpen, setPanelOpen] = useState(false);

  /*
    სერვერზე ყოველთვის ცარიელი ფილტრით ვიხატებით, ანუ HTML სრულ სიას შეიცავს.
    URL-ს ჰიდრატაციის შემდეგ ვკითხულობთ. popstate უკან ღილაკს ამუშავებს.
  */
  const [filters, setFilters] = useState<Filters>(EMPTY);

  useEffect(() => {
    const sync = () => setFilters(fromSearch(window.location.search));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const { categoryId, brand, priceFrom, priceTo, inStockOnly, sort } = filters;

  /**
   * ისტორიას `replaceState`-ით ვცვლით და არა `push`-ით: ფილტრის ყოველი
   * დაჭერა ცალკე ჩანაწერი რომ იყოს, უკან ღილაკს ათჯერ დაჭერა დასჭირდებოდა.
   */
  const update = useCallback((patch: Partial<Filters>) => {
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      const query = toSearch(next);
      const url = query ? `${window.location.pathname}?${query}` : window.location.pathname;
      window.history.replaceState(null, "", url);
      return next;
    });
  }, []);

  /** ერთი პროდუქტი კონკრეტულ ფილტრებს აკმაყოფილებს თუ არა. */
  const matches = useCallback(
    (p: Product, f: { categoryId?: string; brand?: string; price?: boolean; stock?: boolean }) => {
      if (f.categoryId && p.categoryId !== f.categoryId) return false;
      if (f.brand && p.brand !== f.brand) return false;
      if (f.stock && !p.inStock) return false;
      // შეთანხმებით ფასის მქონე პროდუქტს ფასის ფილტრი არ ეხება
      if (f.price && p.price !== null) {
        const from = Number(priceFrom) || 0;
        const to = Number(priceTo) || Infinity;
        if (p.price < from || p.price > to) return false;
      }
      return true;
    },
    [priceFrom, priceTo],
  );

  const hasPriceFilter = Boolean(priceFrom || priceTo);

  /*
    რაოდენობები დანარჩენი ფილტრების გათვალისწინებით ითვლება, თავისი გარეშე.
    ანუ ბრენდის რიცხვი აჩვენებს, რამდენი დარჩება არჩეულ კატეგორიაში — და
    არა რამდენია მთელ კატალოგში. სხვაგვარად რიცხვი შეცდომაში შეიყვანდა.
  */
  const categoryOptions: FilterOption[] = useMemo(() => {
    if (!showCategoryFilter) return [];
    return categories.map((c) => ({
      value: c.id,
      label: t(c.name, locale),
      count: products.filter(
        (p) =>
          p.categoryId === c.id && matches(p, { brand, price: hasPriceFilter, stock: inStockOnly }),
      ).length,
    }));
  }, [
    showCategoryFilter,
    categories,
    products,
    locale,
    brand,
    hasPriceFilter,
    inStockOnly,
    matches,
  ]);

  const brandOptions: FilterOption[] = useMemo(() => {
    const names = Array.from(
      new Set(products.map((p) => p.brand).filter((b): b is string => Boolean(b))),
    ).sort((a, b) => a.localeCompare(b));

    return names.map((name) => ({
      value: name,
      label: name,
      count: products.filter(
        (p) =>
          p.brand === name && matches(p, { categoryId, price: hasPriceFilter, stock: inStockOnly }),
      ).length,
    }));
  }, [products, categoryId, hasPriceFilter, inStockOnly, matches]);

  const visible = useMemo(() => {
    const filtered = products.filter((p) =>
      matches(p, { categoryId, brand, price: hasPriceFilter, stock: inStockOnly }),
    );

    return filtered.sort((a, b) => {
      if (sort === "priceAsc") return (a.price ?? Infinity) - (b.price ?? Infinity);
      if (sort === "priceDesc") return (b.price ?? -Infinity) - (a.price ?? -Infinity);
      return b.createdAt - a.createdAt;
    });
  }, [products, categoryId, brand, hasPriceFilter, inStockOnly, sort, matches]);

  /** აქტიური ფილტრები ჩიპებისთვის — თითოეული ცალკე მოსახსნელი. */
  const chips = useMemo(() => {
    const list: Array<{ key: string; label: string; clear: Partial<Filters> }> = [];

    if (categoryId) {
      const c = categories.find((x) => x.id === categoryId);
      if (c) list.push({ key: "category", label: t(c.name, locale), clear: { categoryId: "" } });
    }
    if (brand) list.push({ key: "brand", label: brand, clear: { brand: "" } });
    if (priceFrom || priceTo) {
      list.push({
        key: "price",
        label: `${priceFrom || "0"} - ${priceTo || "..."} ₾`,
        clear: { priceFrom: "", priceTo: "" },
      });
    }
    if (inStockOnly) {
      list.push({ key: "stock", label: s.catalog.inStockOnly, clear: { inStockOnly: false } });
    }
    return list;
  }, [categoryId, brand, priceFrom, priceTo, inStockOnly, categories, locale, s]);

  function clearAll() {
    update({ categoryId: "", brand: "", priceFrom: "", priceTo: "", inStockOnly: false });
  }

  const priceInputClass =
    "w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-accent";

  const filterPanel = (
    <div className="space-y-5">
      {showCategoryFilter && (
        <FilterList
          title={s.nav.categories}
          options={categoryOptions}
          selected={categoryId}
          onSelect={(v) => update({ categoryId: v })}
          allLabel={s.catalog.allProducts}
          moreLabel={s.catalog.showMore}
          lessLabel={s.catalog.showLess}
        />
      )}

      <FilterList
        title={s.catalog.brand}
        options={brandOptions}
        selected={brand}
        onSelect={(v) => update({ brand: v })}
        allLabel={s.catalog.allBrands}
        moreLabel={s.catalog.showMore}
        lessLabel={s.catalog.showLess}
      />

      <div>
        <span className="mb-1.5 block text-sm font-medium text-ink">{s.catalog.priceRange}</span>
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={priceFrom}
            onChange={(e) => update({ priceFrom: e.target.value })}
            placeholder={s.catalog.from}
            className={priceInputClass}
            aria-label={s.catalog.from}
          />
          <span className="text-muted">-</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={priceTo}
            onChange={(e) => update({ priceTo: e.target.value })}
            placeholder={s.catalog.to}
            className={priceInputClass}
            aria-label={s.catalog.to}
          />
        </div>
      </div>

      <label className="flex items-center gap-2.5">
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) => update({ inStockOnly: e.target.checked })}
          className="h-4 w-4 accent-accent"
        />
        <span className="text-sm text-ink">{s.catalog.inStockOnly}</span>
      </label>

      {chips.length > 0 && (
        <button
          onClick={clearAll}
          className="text-sm font-medium text-accent transition-colors hover:underline"
        >
          {s.catalog.clear}
        </button>
      )}
    </div>
  );

  /*
    კატალოგში ჯერ არც ერთი პროდუქტი არ დევს. ფილტრს, სორტირებას და
    „ნაპოვნია: 0“-ს ამ დროს გასაფილტრი არაფერი აქვთ, ეკრანს კი ავსებენ და
    ვიზიტორს აფიქრებინებენ, რომ თვითონ შეცდა. რჩება მხოლოდ ახსნა.
  */
  if (products.length === 0) return <CatalogEmpty locale={locale} scope={scope} />;

  return (
    <div className="lg:flex lg:gap-8">
      {/* დესკტოპის გვერდითი ფილტრი */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto rounded-lg border border-border bg-surface p-5">
          <h2 className="mb-4 text-sm font-semibold text-ink">{s.catalog.filters}</h2>
          {filterPanel}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/*
          ⚠ `flex-wrap` სავალდებულოა და არა გემოვნების საკითხი.

          სამი ელემენტი — ფილტრის ღილაკი (~120px), „ნაპოვნია: N"
          (`whitespace-nowrap`, ~95px) და სორტირების `select`, რომლის
          სიგანესაც ყველაზე გრძელი `option` კარნახობს (~160px) — ჯამში
          375px-იან ეკრანს (iPhone SE) აჭარბებდა. არც ერთი მათგანი არ
          იკუმშებოდა, ამიტომ ზედმეტი სიგანე **მთელ დოკუმენტს** გადაეცემოდა:
          გვერდი ჰორიზონტალურად ქროლავდა და მარჯვნივ ცარიელი ზოლი ჩნდებოდა
          (2026-09-17, ცოცხალი ეკრანი).

          ახლა `select` საჭიროებისას ახალ ხაზზე გადადის და `ml-auto` მას
          მარჯვნივ ტოვებს.
        */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <button
            onClick={() => setPanelOpen(true)}
            className="flex shrink-0 items-center gap-2 rounded-md border border-border bg-surface px-3 py-2.5 text-sm font-medium text-body transition-colors hover:border-accent hover:text-accent lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {s.catalog.filters}
            {chips.length > 0 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-2xs text-accent-ink">
                {chips.length}
              </span>
            )}
          </button>

          <span className="shrink-0 whitespace-nowrap text-sm text-muted">
            {s.catalog.found}: {visible.length}
          </span>

          <select
            value={sort}
            onChange={(e) => update({ sort: e.target.value as SortKey })}
            className="ml-auto max-w-full rounded-md border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-accent"
            aria-label={s.catalog.sort}
          >
            <option value="newest">{s.catalog.sortNewest}</option>
            <option value="priceAsc">{s.catalog.sortPriceAsc}</option>
            <option value="priceDesc">{s.catalog.sortPriceDesc}</option>
          </select>
        </div>

        {/*
          აქტიური ფილტრების ჩიპები. ადრე არჩეული მხოლოდ თავად select-ში ჩანდა,
          მობილურზე კი პანელის დახურვის შემდეგ საერთოდ არსად.
        */}
        {chips.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted">{s.catalog.activeFilters}:</span>
            {chips.map((chip) => (
              <button
                key={chip.key}
                onClick={() => update(chip.clear)}
                className="flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent hover:text-accent-ink"
              >
                {chip.label}
                <X className="h-3 w-3" />
              </button>
            ))}
            <button
              onClick={clearAll}
              className="text-xs text-muted transition-colors hover:text-ink"
            >
              {s.catalog.clear}
            </button>
          </div>
        )}

        {visible.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visible.map((product, index) => (
              <ProductCard key={product.id} product={product} locale={locale} priority={index < 4} />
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
          <div className="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-lg bg-surface">
            <div className="flex shrink-0 items-center justify-between border-b border-border p-5 pb-3">
              <h2 className="text-lg font-semibold text-ink">{s.catalog.filters}</h2>
              <button
                onClick={() => setPanelOpen(false)}
                className="rounded-md p-2 text-muted transition-colors hover:text-ink"
                aria-label={s.nav.close}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">{filterPanel}</div>

            {/*
              შედეგის რაოდენობა ცალკე, მიწებებულ ზოლში: ადრე ღილაკი სიის
              ბოლოში იყო და გრძელ პანელში ვიზიტორს ჩამოქროლვა უწევდა, რომ
              საერთოდ დაენახა, ფილტრმა რამდენი დატოვა.
            */}
            <div className="shrink-0 border-t border-border p-4">
              <button
                onClick={() => setPanelOpen(false)}
                className="w-full rounded-md bg-accent px-4 py-3 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
              >
                {s.catalog.showResults}: {visible.length}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
