"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ImageOff, Search } from "lucide-react";
import { formatPrice, t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { MIN_QUERY_LENGTH, buildHaystack, matchesQuery } from "@/lib/search";
import type { Locale, SearchIndex, SearchIndexProduct } from "@/types";

/**
 * ცოცხალი ძებნის მინიშნებები ნავიგაციაში.
 *
 * ვიზიტორი აკრეფას იწყებს და ჩამოშლილში მაშინვე ხედავს პროდუქტებს ფოტოთი
 * და ფასით — ძებნის გვერდზე გადასვლის გარეშე.
 *
 * ── როგორ მუშაობს მონაცემი ──
 *
 * ინდექსი (`/api/search-index`) ერთხელ ჩამოდის, პირველივე შეხებაზე, და
 * შემდეგ ყველა დამთხვევა ბრაუზერში ითვლება. ანუ ყოველ ასოზე სერვერთან
 * მიმართვა არ ხდება: შედეგი აკრეფის სისწრაფით ჩნდება და Firestore-ის
 * წაკითხვებსაც არ ხარჯავს.
 *
 * ── დამთხვევის წესები ──
 *
 * იგივე `lib/search.ts` მუშაობს, რაც ძებნის გვერდზე — ტრანსლიტერაცია,
 * სინონიმები, ფუძეზე დაყვანა.
 *
 * ⚠ ერთი შეგნებული სხვაობაა: ჩამოშლილი აღწერებში არ ეძებს (ინდექსში ისინი
 * არ გადმოდის, თორემ სია რამდენჯერმე დამძიმდებოდა). ვინაიდან გვერდის
 * საძებნი ტექსტი ამის გარდა ყველაფერს იმეორებს, გვერდის შედეგები
 * ჩამოშლილის შედეგებს ყოველთვის შეიცავს. მიმართულება სწორია: „ყველა
 * შედეგი“ ვიზიტორს მეტს აჩვენებს და არა ნაკლებს.
 */

/** რამდენი მინიშნება ჩანს. მეტი უკვე სია ხდება და არა მინიშნება. */
const MAX_SUGGESTIONS = 8;

/*
  ინდექსი მოდულის დონეზეა დამახსოვრებული და არა კომპონენტში: ასე ის სესიაში
  ერთხელ ჩამოდის, მაშინაც კი, თუ კომპონენტი ხელახლა დაიმონტაჟდა.

  ⚠ ჩავარდნილი მოთხოვნა ქეშში არ რჩება (იგივე წესი, რაც
  `lib/server-data.ts`-ის memo-შია): ერთი წარუმატებელი ქსელი მინიშნებებს
  სესიის ბოლომდე რომ არ გამორთოს.
*/
let indexRequest: Promise<SearchIndex> | null = null;

function fetchIndex(): Promise<SearchIndex> {
  indexRequest ??= fetch("/api/search-index")
    .then((res) => {
      if (!res.ok) throw new Error(`search-index: ${res.status}`);
      return res.json() as Promise<SearchIndex>;
    })
    .catch((err: unknown) => {
      indexRequest = null;
      throw err;
    });

  return indexRequest;
}

export default function SearchSuggest({ locale }: { locale: Locale }) {
  const s = strings(locale);
  const router = useRouter();

  const [term, setTerm] = useState("");
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  /** კლავიატურით არჩეული ხაზი; -1 = არჩეული არ არის */
  const [active, setActive] = useState(-1);

  const rootRef = useRef<HTMLFormElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  /*
    ინდექსს ველის პირველივე ფოკუსზე ვითხოვთ და არა პირველ ასოზე: სანამ
    ვიზიტორი ორ სიმბოლოს აკრეფს, სია უკვე ჩამოსულია და ჩამოშლილი
    "იტვირთება"-ს გარეშე იხსნება.
  */
  const ensureIndex = useCallback(() => {
    if (index) return;
    setFailed(false);
    fetchIndex()
      .then(setIndex)
      .catch((err: unknown) => {
        /*
          ⚠ ჩავარდნაზე ჩამოშლილი საერთოდ არ იხსნება და ველი ისე იქცევა,
          როგორც აქამდე: Enter ძებნის გვერდზე გადაიყვანს, სადაც მონაცემი
          სერვერიდან მოდის. სამუდამო „იტვირთება...“ ტყუილი იქნებოდა.
        */
        setFailed(true);
        console.error("[search] ინდექსი ვერ ჩამოვიდა", err);
      });
  }, [index]);

  // გარეთ დაჭერაზე ჩამოშლილი იხურება — იგივე წესი, რაც mega-menu-ს აქვს
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const query = term.trim();
  const hasQuery = query.length >= MIN_QUERY_LENGTH;

  /*
    საძებნი ტექსტი ერთხელ იგება. აკრეფისას მხოლოდ დამთხვევა ითვლება —
    400 პროდუქტზე ყოველ ასოზე ხელახლა აგება შესამჩნევ შეფერხებას მისცემდა.

    ⚠ კატეგორიის დასახელება მხოლოდ მიმდინარე ენაზე შედის, ზუსტად ისე,
    როგორც ძებნის გვერდზე. სამივე ენის ჩამატება ჩამოშლილს გვერდზე მეტის
    პოვნის საშუალებას მისცემდა და „ყველა შედეგი“ ნაკლებს დააბრუნებდა.
  */
  const entries = useMemo(() => {
    if (!index) return [];
    return index.products.map((product) => ({
      product,
      haystack: buildHaystack([
        product.title.ka,
        product.title.en,
        product.title.ru,
        product.brand,
        product.sku,
        t(index.categories[product.categoryId], locale),
      ]),
    }));
  }, [index, locale]);

  const results = useMemo(() => {
    if (!hasQuery) return [];

    const found: SearchIndexProduct[] = [];
    for (const entry of entries) {
      if (!matchesQuery(entry.haystack, query)) continue;
      found.push(entry.product);
      if (found.length === MAX_SUGGESTIONS) break;
    }
    return found;
  }, [entries, query, hasQuery]);

  // არჩეული ხაზი ხედში: რვა შედეგი დაბალ ეკრანზე შეიძლება არ ჩანდეს
  useEffect(() => {
    if (active < 0) return;
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const showPanel = open && hasQuery && !failed;
  const productHref = (product: SearchIndexProduct) => `/${locale}/products/${product.slug}`;

  function close() {
    setOpen(false);
    setActive(-1);
  }

  /** სრული ძებნის გვერდი — Enter არჩეული ხაზის გარეშე და ბოლო ხაზის ბმული. */
  function goToResults() {
    if (!query) return;
    router.push(`/${locale}/search?q=${encodeURIComponent(query)}`);
    setTerm("");
    close();
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    goToResults();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      // ჯერ ჩამოშლილი, მერე ველი: პირველი Escape შედეგებს ხურავს,
      // მეორე კი აკრეფილს შლის
      if (showPanel) {
        /*
          ⚠ preventDefault-ის გარეშე ეს ორსაფეხურიანი ქცევა არ მუშაობს:
          Chrome `type="search"` ველს Escape-ზე თვითონ ასუფთავებს, ანუ
          პირველივე დაჭერა ერთდროულად ტექსტსაც შლიდა და სიასაც ხურავდა.
        */
        e.preventDefault();
        close();
      } else {
        setTerm("");
      }
      return;
    }

    if (e.key === "Tab") {
      close();
      return;
    }

    if (results.length === 0) return;

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);

      // ციკლური გადაადგილება -1-ის (არჩევანის გარეშე) ჩათვლით, რომ
      // სიიდან თავისუფლად გამოსვლა შეიძლებოდეს
      const step = e.key === "ArrowDown" ? 1 : -1;
      const total = results.length + 1;
      setActive((prev) => ((prev + 1 + step + total) % total) - 1);
      return;
    }

    if (e.key === "Enter" && active >= 0 && results[active]) {
      e.preventDefault();
      router.push(productHref(results[active]));
      setTerm("");
      close();
    }
  }

  return (
    <form
      ref={rootRef}
      onSubmit={onSubmit}
      role="search"
      className="relative ml-auto hidden max-w-lg flex-1 lg:block"
    >
      <div className="flex overflow-hidden rounded-md border border-border transition-colors focus-within:border-accent">
        <input
          type="search"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          value={term}
          onChange={(e) => {
            // ⚠ ფოკუსზე დაყრდნობა საკმარისი არ არის: ტექსტი ველში
            // ჩასმითაც და ბრაუზერის ავტოშევსებითაც ჩნდება, ფოკუსის
            // მოვლენის გარეშე — მაშინ სია სამუდამოდ „იტვირთება“ დარჩებოდა
            ensureIndex();
            setTerm(e.target.value);
            setOpen(true);
            // ახალი მოთხოვნა → არჩევანი თავიდან, თორემ ისარი ძველ
            // ადგილზე დარჩებოდა და Enter სხვა პროდუქტს გახსნიდა
            setActive(-1);
          }}
          onFocus={() => {
            ensureIndex();
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder={s.catalog.searchPlaceholder}
          className="min-w-0 flex-1 bg-surface-alt px-4 py-3 text-sm text-ink outline-none"
        />
        <button
          type="submit"
          className="flex items-center bg-ink px-4 text-white transition-colors hover:bg-accent"
          aria-label={s.nav.search}
        >
          <Search className="h-5 w-5" />
        </button>
      </div>

      {showPanel && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-lg border border-border bg-surface shadow-card-hover">
          {results.length > 0 ? (
            <ul ref={listRef} id={listId} role="listbox" className="max-h-[70vh] overflow-y-auto">
              {results.map((product, i) => (
                <li key={product.slug} role="presentation">
                  <Link
                    href={productHref(product)}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => {
                      setTerm("");
                      close();
                    }}
                    className={`flex items-center gap-3 px-3 py-2 transition-colors ${
                      i === active ? "bg-accent-soft" : ""
                    }`}
                  >
                    <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-surface-alt">
                      {product.image ? (
                        <Image
                          src={product.image}
                          alt=""
                          fill
                          sizes="48px"
                          className="object-contain p-1"
                        />
                      ) : (
                        <ImageOff className="absolute inset-0 m-auto h-4 w-4 text-muted" />
                      )}
                    </span>

                    <span className="min-w-0 flex-1">
                      {product.brand && (
                        <span className="block text-2xs uppercase tracking-wide text-muted">
                          {product.brand}
                        </span>
                      )}
                      {/*
                        ⚠ ორი ხაზი და არა `truncate`: ერთხაზიანი ჭრა
                        სათაურის ბოლოს კარგავდა, სადაც ფაუნდერები
                        საჩუქრის პირობას წერენ.
                      */}
                      <span className="line-clamp-2 block text-sm text-ink">
                        {t(product.title, locale)}
                      </span>
                    </span>

                    <span className="shrink-0 text-sm font-semibold text-ink">
                      {product.price === null
                        ? s.product.priceOnRequest
                        : formatPrice(product.price, locale)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-4 text-sm text-muted">
              {!index
                ? s.common.loading
                : index.products.length === 0
                  ? s.catalog.emptyCatalog
                  : s.catalog.empty}
            </p>
          )}

          <button
            type="submit"
            className="block w-full border-t border-border bg-surface-alt px-4 py-2.5 text-center text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
          >
            {s.catalog.allResults}
          </button>
        </div>
      )}
    </form>
  );
}
