"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ImageOff, Minus, Plus, Trash2, Truck } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { formatPrice, t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import type { CartIssue, CartLineView, CartValidation, Locale } from "@/types";

/**
 * კალათის გვერდი.
 *
 * ⚠ ეკრანზე ნაჩვენები ყველა ციფრი სერვერიდან მოდის (`/api/cart/validate`).
 * ბრაუზერში მხოლოდ `{productId, qty}` ინახება, ამიტომ დასახელება, ფასი და
 * ჯამი აქ არ ითვლება — მხოლოდ იხატება. ეს არ არის სიფრთხილე მარაგისთვის:
 * localStorage რედაქტირებადია და ადგილზე დათვლილი ჯამი არაფრის მტკიცებულება
 * არ იქნებოდა.
 */

type Notice = { productId: string; issue: CartIssue };

const EMPTY_VIEW: CartValidation = { lines: [], removed: [], subtotal: 0 };

export default function CartClient({ locale }: { locale: Locale }) {
  const s = strings(locale);
  const { lines, ready, setQty, remove, clear } = useCart();

  const [data, setData] = useState<CartValidation | null>(null);
  const [failed, setFailed] = useState(false);
  const [notices, setNotices] = useState<Notice[]>([]);

  /*
    ბოლო დადასტურებული ფასები. სერვერს ვუგზავნით იმას, რაც მომხმარებელს
    *ეკრანზე ეწერა* — მხოლოდ ასე შეიძლება ფასის ცვლილების დაფიქსირება
    (იხ. `types/index.ts` → `CartValidationInput`). ref და არა state:
    მისი ცვლილება ხელახლა დახატვას არ საჭიროებს.
  */
  const seenPrices = useRef(new Map<string, number>());

  /*
    ავტომატური შესწორებები, რომლებიც პასუხმა მოითხოვა. ისინი `useCart`-ს
    ეფექტიდან ეუბნებიან რაღაცას, ანუ ვალიდაციის ახალ რაუნდს იწვევენ —
    ციკლი ერთ ბრუნზე ჩერდება, რადგან შესწორებული კალათა იმავე პასუხს
    მეორედ აღარ იღებს.
  */
  const applyServerFixes = useCallback(
    (result: CartValidation) => {
      for (const { productId } of result.removed) remove(productId);
      for (const line of result.lines) {
        if (line.issues.includes("qty_reduced")) setQty(line.productId, line.qty);
      }
    },
    [remove, setQty],
  );

  useEffect(() => {
    /*
      ცარიელი კალათა სერვერს არ ეკითხება და `data`-საც არ ცვლის: ცარიელი
      მდგომარეობა ქვემოთ `lines`-იდან გამოითვლება. ეფექტში მისი ჩაწერა
      ზედმეტ რენდერს იწვევდა — და სწორედ ამას კრძალავს `set-state-in-effect`.
    */
    if (!ready || lines.length === 0) return;

    const controller = new AbortController();

    /*
      მცირე დაყოვნება: რაოდენობის ისარზე სწრაფი დაწკაპუნება რამდენიმე
      მოთხოვნას გაუშვებდა და ბოლო პასუხი შეიძლება პირველზე ადრე
      დაბრუნებულიყო.
    */
    const timer = setTimeout(() => {
      fetch("/api/cart/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          lines: lines.map((l) => {
            const seen = seenPrices.current.get(l.productId);
            return {
              productId: l.productId,
              qty: l.qty,
              ...(seen !== undefined ? { expectedUnitPrice: seen } : {}),
            };
          }),
        }),
      })
        .then((res) => (res.ok ? (res.json() as Promise<CartValidation>) : Promise.reject(res)))
        .then((result) => {
          for (const line of result.lines) seenPrices.current.set(line.productId, line.unitPrice);

          setData(result);
          setFailed(false);

          const fresh = [
            ...result.removed,
            ...result.lines.flatMap((line) =>
              line.issues.map((issue) => ({ productId: line.productId, issue })),
            ),
          ];
          if (fresh.length > 0) setNotices(fresh);

          applyServerFixes(result);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          setFailed(true);
        });
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [lines, ready, applyServerFixes]);

  const issueText: Record<CartIssue, string> = {
    not_found: s.cart.issueNotFound,
    inactive: s.cart.issueInactive,
    quote_only: s.cart.issueQuoteOnly,
    out_of_stock: s.cart.issueOutOfStock,
    qty_reduced: s.cart.issueQtyReduced,
    price_changed: s.cart.issuePriceChanged,
  };

  /*
    ⚠ სანამ localStorage არ წაკითხულა, „კალათა ცარიელია" არ უნდა დაიხატოს:
    გვერდი პრერენდერდება და ეს ტექსტი ყველას გაუელვებდა, ვისაც კალათა
    სინამდვილეში სავსე აქვს.
  */
  if (!ready || (lines.length > 0 && data === null && !failed)) {
    return (
      <Shell title={s.cart.title}>
        <p className="text-base text-muted">{s.common.loading}</p>
      </Shell>
    );
  }

  if (failed) {
    return (
      <Shell title={s.cart.title}>
        <p className="text-base text-muted">{s.common.error}</p>
      </Shell>
    );
  }

  /*
    ⚠ ხაზები და ჯამი ერთად მოდის სერვერიდან და ადგილზე არ ისწორება. ცდუნება
    ისაა, რომ წაშლილი ხაზი მაშინვე გაქრეს — მაგრამ მაშინ ჯამი ერთი წამით
    აღარ დაემთხვეოდა ნაჩვენებ ნივთებს. ფულის ციფრში ასეთი შეუსაბამობა
    უფრო ცუდია, ვიდრე 300 მილიწამიანი დაყოვნება.
  */
  const view: CartValidation =
    lines.length === 0 ? { lines: [], removed: [], subtotal: 0 } : (data ?? EMPTY_VIEW);

  return (
    <Shell title={s.cart.title}>
      {notices.length > 0 && (
        <div className="mb-5 rounded-md border border-border bg-surface p-4">
          <p className="mb-1.5 text-sm font-medium text-ink">{s.cart.changedTitle}</p>
          <ul className="space-y-1">
            {notices.map((n) => (
              <li key={`${n.productId}-${n.issue}`} className="text-sm text-muted">
                {issueText[n.issue]}
              </li>
            ))}
          </ul>
        </div>
      )}

      {view.lines.length === 0 ? (
        <div className="rounded-md border border-border bg-surface p-8 text-center">
          <p className="text-lg font-medium text-ink">{s.cart.empty}</p>
          <p className="mt-1.5 text-base text-muted">{s.cart.emptyHint}</p>
          <Link
            href={`/${locale}/catalog`}
            className="mt-5 inline-block rounded-md bg-accent px-6 py-3 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
          >
            {s.cart.emptyCta}
          </Link>
        </div>
      ) : (
        /*
          ⚠ `items-start` sticky-სთვისაა. grid-ში ელემენტი ნაგულისხმევად
          მთელ სიმაღლეზე იჭიმება და `sticky` ასეთ ბლოკზე არაფერს აკეთებს —
          მას „გასაწებებელი" თავისუფალი სივრცე სჭირდება.
        */
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
          <ul className="space-y-3">
            {view.lines.map((line) => (
              <Row
                key={line.productId}
                line={line}
                locale={locale}
                onQty={setQty}
                onRemove={remove}
              />
            ))}
          </ul>

          {/*
            ⚠ `sticky top-24` — გრძელ კალათაზე ჯამი და „შეკვეთის გაფორმება"
            ეკრანიდან არ უნდა გავიდეს. 24 (6rem) ნავიგაციის სიმაღლეზეა
            აღებული, რომ ბლოკი მის ქვეშ არ შეცურდეს.

            ⚠ ფონი `surface-alt`-ია და არა `neutral-50`: პროექტს საკუთარი
            პალიტრა აქვს (`app/globals.css`) და Tailwind-ის ნაგულისხმევი
            ფერის ჩასმა ორ ერთმანეთისგან დამოუკიდებელ ნაცრისფერს გააჩენდა.
          */}
          <aside className="rounded-lg border border-border bg-surface-alt/70 p-5 shadow-card lg:sticky lg:top-24">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted">{s.cart.subtotal}</span>
              <span className="text-2xl font-semibold tracking-tight text-ink">
                {formatPrice(view.subtotal, locale)}
              </span>
            </div>

            {/*
              ⚠ მიწოდება ჯამში არ არის და ეს ცხადად უნდა ეწეროს. ჩვენი
              გამოქვეყნებული პირობა (`content/legal.ts`) რეგიონზე ღირებულებას
              ოპერატორთან ათანხმებინებს — „წინასწარ შეუთანხმებელი გადასახადი
              არ დაგერიცხებათ". მდუმარე `subtotal` საბოლოო თანხად წაიკითხებოდა.
            */}
            <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-muted">
              <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {s.cart.deliveryNote}
            </p>

            <Link
              href={`/${locale}/checkout`}
              className="mt-5 block w-full rounded-md bg-accent px-6 py-3.5 text-center text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
            >
              {s.cart.checkout}
            </Link>

            {/*
              ⚠ ორი მეორეხარისხოვანი მოქმედება, ორივე ტექსტური და ნაცრისფერი —
              მთავარი ღილაკი ერთია და ის ზემოთაა. „კატალოგში დაბრუნება"
              ისრით მარცხნივ: ადრე იწერებოდა „ყიდვის გაგრძელება", რაც
              შეკვეთის გაფორმებას ჰგავდა და აბნევდა.
            */}
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
              <Link
                href={`/${locale}/catalog`}
                className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-accent"
              >
                <ArrowLeft className="h-4 w-4" />
                {s.cart.continueShopping}
              </Link>

              <button
                type="button"
                onClick={() => {
                  setNotices([]);
                  clear();
                }}
                className="text-xs text-muted underline-offset-2 transition-colors hover:text-danger hover:underline"
              >
                {s.cart.clear}
              </button>
            </div>
          </aside>

          {/*
            ⚠ მობილურის მუდმივი ზოლი. გრძელ კალათაზე „შეკვეთის გაფორმება"
            ეკრანიდან ქრებოდა და მყიდველს სქროლი უწევდა უკან — დესკტოპზე
            ამას `lg:sticky` აგვარებს, მობილურზე კი sticky სვეტი არ
            არსებობს, რადგან ბლოკები ერთმანეთის ქვეშ დგას.

            ⚠ `env(safe-area-inset-bottom)` iPhone-ის ჟესტების ზოლისთვისაა:
            მის გარეშე ღილაკი სისტემის ხაზს ედება და დაჭერა არ გამოდის.
          */}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-4 pt-3 backdrop-blur lg:hidden [padding-bottom:calc(0.75rem+env(safe-area-inset-bottom))]">
            <div className="mx-auto flex max-w-7xl items-center gap-4">
              <div className="min-w-0">
                <p className="text-2xs text-muted">{s.cart.subtotal}</p>
                <p className="text-xl font-semibold tracking-tight text-ink">
                  {formatPrice(view.subtotal, locale)}
                </p>
              </div>

              <Link
                href={`/${locale}/checkout`}
                className="ml-auto shrink-0 rounded-md bg-accent px-6 py-3 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
              >
                {s.cart.checkout}
              </Link>
            </div>
          </div>
        </div>
      )}
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    /*
      ⚠ ქვედა padding მობილურზე გაზრდილია: ფიქსირებული ზოლი გვერდის
      ბოლო ბლოკს ფარავდა და „კალათის გასუფთავება" ხელმიუწვდომელი ხდებოდა.
    */
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-8 lg:pb-8">
      <h1 className="font-display mb-5 text-2xl text-ink lg:text-3xl">{title}</h1>
      {children}
    </div>
  );
}

function Row({
  line,
  locale,
  onQty,
  onRemove,
}: {
  line: CartLineView;
  locale: Locale;
  onQty: (productId: string, qty: number) => void;
  onRemove: (productId: string) => void;
}) {
  const s = strings(locale);
  const title = t(line.title, locale);
  const atMax = line.maxQty !== null && line.qty >= line.maxQty;

  return (
    <li className="flex gap-3 rounded-lg border border-border bg-surface p-3 transition-colors hover:border-border-strong sm:gap-4 sm:p-4">
      <Link
        href={`/${locale}/products/${line.slug}`}
        className="relative h-20 w-20 shrink-0 overflow-hidden rounded bg-surface sm:h-24 sm:w-24"
      >
        {line.imageUrl ? (
          <Image
            src={line.imageUrl}
            alt={title}
            fill
            sizes="80px"
            className="object-contain p-1"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-muted">
            <ImageOff className="h-6 w-6" />
          </span>
        )}
      </Link>

      <div className="min-w-0 flex-1">
        {/*
          ⚠ დასახელება **სრულად** ჩანს და არ იჭრება.

          აქ `line-clamp-2` იდო. ფაუნდერები სათაურშივე წერენ
          „+ საჩუქრად მოყვება …", ანუ სწორედ ის ნაწილი იკარგებოდა,
          რომელიც ყიდის — და მობილურზე ეს 2026-09-17-ს ცოცხალ ტესტზე
          ნათლად გამოჩნდა. გრძელი სათაური ხაზს აგრძელებს და ეს ჯობია,
          ვიდრე დაფარული პირობა.
        */}
        <Link
          href={`/${locale}/products/${line.slug}`}
          /*
            ⚠ `break-words` სწორედ იმიტომ, რომ ჭრა მოვხსენით: გრძელი
            უწყვეტი მოდელის კოდი (ჰარესა და დეფისის გარეშე) ბარათს
            გააგანიერებდა და მთელ გვერდს ჰორიზონტალურად აქროლებდა.
          */
          className="block break-words text-base leading-snug text-ink transition-colors hover:text-accent"
        >
          {title}
        </Link>

        <p className="mt-0.5 text-sm text-muted">{formatPrice(line.unitPrice, locale)}</p>

        {/*
          ⚠ `flex-wrap` + ხაზის ჯამი აქვე მობილურისთვისაა: ვიწრო ეკრანზე
          მესამე სვეტი ბარათს ჭიმავდა და დასახელებას ორ ასოზე ჭრიდა.
          ≥sm-ზე ჯამი მარჯვენა სვეტში ბრუნდება.
        */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-2">
            {/*
              ღილაკები 36×36 — თითის მინიმალურ სამიზნეს უახლოვდება და
              ისრებზე მოხვედრა მობილურზე აღარ ითხოვს სიზუსტეს.
            */}
            <div className="flex items-center overflow-hidden rounded-md border border-border">
              <button
                type="button"
                aria-label={`${s.cart.qty} −`}
                onClick={() => onQty(line.productId, line.qty - 1)}
                className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:bg-surface-alt hover:text-accent"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-9 px-1 text-center text-sm font-medium text-ink">
                {line.qty}
              </span>
              <button
                type="button"
                aria-label={`${s.cart.qty} +`}
                disabled={atMax}
                onClick={() => onQty(line.productId, line.qty + 1)}
                className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:bg-surface-alt hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              aria-label={s.cart.remove}
              onClick={() => onRemove(line.productId)}
              className="flex h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 className="h-4 w-4" />
            </button>

            {line.maxQty !== null && (
              <span className="text-xs text-muted">
                {s.cart.maxAvailable.replace("{n}", String(line.maxQty))}
              </span>
            )}
          </div>

          <span className="text-lg font-semibold text-ink sm:hidden">
            {formatPrice(line.lineTotal, locale)}
          </span>
        </div>
      </div>

      <div className="hidden shrink-0 text-right sm:block">
        <span className="text-lg font-semibold tracking-tight text-ink">
          {formatPrice(line.lineTotal, locale)}
        </span>
      </div>
    </li>
  );
}
