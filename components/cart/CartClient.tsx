"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, Minus, Plus, Trash2 } from "lucide-react";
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
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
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

          <aside className="h-fit rounded-md border border-border bg-surface p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-base text-body">{s.cart.subtotal}</span>
              <span className="text-xl font-semibold text-ink">
                {formatPrice(view.subtotal, locale)}
              </span>
            </div>

            {/*
              ⚠ მიწოდება ჯამში არ არის და ეს ცხადად უნდა ეწეროს. ჩვენი
              გამოქვეყნებული პირობა (`content/legal.ts`) რეგიონზე ღირებულებას
              ოპერატორთან ათანხმებინებს — „წინასწარ შეუთანხმებელი გადასახადი
              არ დაგერიცხებათ". მდუმარე `subtotal` საბოლოო თანხად წაიკითხებოდა.
            */}
            <p className="mt-2 text-sm text-muted">{s.cart.deliveryNote}</p>

            <Link
              href={`/${locale}/checkout`}
              className="mt-5 block w-full rounded-md bg-accent px-6 py-3.5 text-center text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
            >
              {s.cart.checkout}
            </Link>

            <div className="mt-3 flex items-center justify-between">
              <Link href={`/${locale}/catalog`} className="text-sm text-muted hover:text-accent">
                {s.cart.continueShopping}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setNotices([]);
                  clear();
                }}
                className="text-sm text-muted transition-colors hover:text-danger"
              >
                {s.cart.clear}
              </button>
            </div>
          </aside>
        </div>
      )}
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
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
    <li className="flex gap-4 rounded-md border border-border bg-surface p-3">
      <Link
        href={`/${locale}/products/${line.slug}`}
        className="relative h-20 w-20 shrink-0 overflow-hidden rounded bg-surface"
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
        <Link
          href={`/${locale}/products/${line.slug}`}
          className="line-clamp-2 text-base text-ink transition-colors hover:text-accent"
        >
          {title}
        </Link>

        <p className="mt-0.5 text-sm text-muted">{formatPrice(line.unitPrice, locale)}</p>

        <div className="mt-2 flex items-center gap-3">
          <div className="flex items-center rounded border border-border">
            <button
              type="button"
              aria-label={`${s.cart.qty} −`}
              onClick={() => onQty(line.productId, line.qty - 1)}
              className="px-2.5 py-1.5 text-muted transition-colors hover:text-accent"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-8 text-center text-sm text-ink">{line.qty}</span>
            <button
              type="button"
              aria-label={`${s.cart.qty} +`}
              disabled={atMax}
              onClick={() => onQty(line.productId, line.qty + 1)}
              className="px-2.5 py-1.5 text-muted transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            aria-label={s.cart.remove}
            onClick={() => onRemove(line.productId)}
            className="text-muted transition-colors hover:text-danger"
          >
            <Trash2 className="h-4 w-4" />
          </button>

          {line.maxQty !== null && (
            <span className="text-xs text-muted">
              {s.cart.maxAvailable.replace("{n}", String(line.maxQty))}
            </span>
          )}
        </div>
      </div>

      <div className="shrink-0 text-right">
        <span className="text-base font-semibold text-ink">
          {formatPrice(line.lineTotal, locale)}
        </span>
      </div>
    </li>
  );
}
