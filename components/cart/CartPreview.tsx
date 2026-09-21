"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, X } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { formatPrice, t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import type { CartValidation, Locale } from "@/types";

/**
 * მინი-კალათა ნავიგაციის ქვეშ.
 *
 * ⚠ **რატომ არსებობს.** 2026-09-17-ს, ცოცხალ საიტზე გავლილმა ტესტმა
 * აჩვენა, რომ „კატალოგში დაბრუნებაზე" დაჭერის შემდეგ მყიდველს ეგონა,
 * არჩეული ნივთი დაკარგა: ერთადერთი მინიშნება ხატულაზე პატარა ციფრი იყო.
 * აქ ნივთი ფოტოთი და ფასით ჩანს, ანუ „სად წავიდა ჩემი ტელევიზორი"
 * კითხვა აღარ ჩნდება.
 *
 * ⚠ მონაცემები **მხოლოდ გახსნისას** იტვირთება. კალათის შიგთავსი
 * ბრაუზერში მხოლოდ `{productId, qty}`-ია, ანუ დასახელება და ფასი
 * სერვერიდან უნდა მოვიდეს — ყოველ გვერდზე ავტომატური მოთხოვნა
 * Firestore-ის კვოტას ტყუილად დახარჯავდა (`docs/status.md`: ლიმიტი ამ
 * პროექტში უკვე ერთხელ ამოიწურა და საიტი ვერ განთავსდა).
 */

/** რამდენი ხაზი ჩანს — დანარჩენი „და კიდევ {n}"-ად იკრიბება. */
const VISIBLE_LINES = 3;

export default function CartPreview({
  locale,
  triggerRef,
  onClose,
}: {
  locale: Locale;
  /** ღილაკი, რომელმაც პანელი გახსნა — გარეთ დაწკაპუნებად არ ჩაითვლება */
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const s = strings(locale);
  const { lines, applyValidation } = useCart();

  const [data, setData] = useState<CartValidation | null>(null);
  const [failed, setFailed] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);

  /*
    ⚠ `lines` დამოკიდებულებად უსაფრთხოა: `useCart` გარე საცავს
    `useSyncExternalStore`-ით კითხულობს და იმავე მასივს აბრუნებს, სანამ
    კალათა რეალურად არ შეიცვლება (`lib/cart-context.tsx` → `EMPTY`/`cache`).
    ანუ მოთხოვნა ყოველ რენდერზე კი არა, მხოლოდ შიგთავსის ცვლილებაზე მიდის —
    იგივე ნიმუშია `CartClient`-ში.
  */
  useEffect(() => {
    if (lines.length === 0) return;

    const controller = new AbortController();

    fetch("/api/cart/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ lines }),
    })
      .then((res) => (res.ok ? (res.json() as Promise<CartValidation>) : Promise.reject(res)))
      .then((result) => {
        setData(result);

        /*
          ⚠ **ნიშნულის გასწორება.** `count` localStorage-ს ითვლის და არა ამ
          სიას. სერვერის მიერ ამოგდებული ხაზი (წაშლილი პროდუქტი, `quote`
          კატეგორია, ამოწურული მარაგი) აქ უხილავია, ხატულაზე კი ისევ
          ითვლება — ზუსტად ასე გამოჩნდა ცარიელ კალათაზე „1" (2026-09-21).

          ⚠ აქ ჩუმად ვასწორებთ და შეტყობინებას არ ვაჩვენებთ: პანელი
          ნივთის ნახვის ადგილია და არა გადაწყვეტილების. ვინც მიზეზს
          ეძებს, კალათის გვერდზე ხედავს, რომელი ხაზი და რატომ ამოვარდა.
        */
        applyValidation(result);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setFailed(true);
      });

    return () => controller.abort();
  }, [lines, applyValidation]);

  /* Escape და გარეთ დაწკაპუნება — ორივე ჩვეული გზაა პანელის დასახურად. */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    function onPointer(e: PointerEvent) {
      const target = e.target as Node;
      /*
        ⚠ ღილაკიც გამორიცხულია და არა მხოლოდ პანელი: მის გარეშე იმავე
        დაწკაპუნებაზე პანელი ჯერ დაიხურებოდა, მერე ღილაკის `onClick`
        ისევ გახსნიდა — ანუ ვერასოდეს დაიხურებოდა.
      */
      if (triggerRef.current?.contains(target)) return;
      if (panelRef.current && !panelRef.current.contains(target)) onClose();
    }

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer, true);

    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [onClose, triggerRef]);

  const visible = (data?.lines ?? []).slice(0, VISIBLE_LINES);
  const hidden = Math.max(0, (data?.lines.length ?? 0) - visible.length);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={s.cart.previewTitle}
      /*
        ⚠ **`right-0` და არა `inset-x-*`.**

        აქ იდგა `inset-x-2 … sm:inset-x-auto sm:right-0 sm:w-80` იმ
        განზრახვით, რომ მობილურზე პანელი ეკრანის სიგანეზე გაშლილიყო.
        მაგრამ `absolute` უახლოეს **პოზიციონირებულ წინაპარს** ეყრდნობა,
        ეს კი კალათის ღილაკის 40-პიქსელიანი კონტეინერია (`CartLink` →
        `relative`) და არა ეკრანი. შედეგად `left: 8px; right: 8px`
        24-პიქსელიან პანელს ნიშნავდა: სათაური ორ ხაზად იტეხებოდა, ფასი
        კიდეს გადმოსდიოდა და ბლოკი ეკრანს მარჯვნივ სცდებოდა
        (2026-09-17, ცოცხალი ეკრანი).

        ⚠ სიგანეს **ორივე ზღვარი** სჭირდება: `w-80` სასურველია,
        `max-w` კი ვიწრო ეკრანზე მას ვიწროვდება. მხოლოდ `w-80`
        320px-იან ტელეფონზე ისევ გადმოვარდებოდა; მხოლოდ `max-w`
        კი პანელს შიგთავსის სიგანეზე დაიყვანდა.

        ანგარიში 375px-ზე: მარჯვენა კიდე = 375 − 16 (`px-4`) = 359,
        სიგანე = min(320, 375 − 24) = 320, მარცხენა კიდე = 39. ✓
      */
      className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-lg border border-border bg-surface p-4 shadow-modal"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="truncate text-sm font-semibold text-ink">{s.cart.previewTitle}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label={s.cart.previewClose}
          className="-m-1 rounded-md p-1 text-muted transition-colors hover:bg-surface-alt hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {failed ? (
        <p className="text-sm text-muted">{s.common.error}</p>
      ) : data === null ? (
        <p className="text-sm text-muted">{s.common.loading}</p>
      ) : (
        <>
          <ul className="space-y-3">
            {visible.map((line) => (
              <li key={line.productId} className="flex gap-3">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded bg-surface-alt">
                  {line.imageUrl ? (
                    <Image
                      src={line.imageUrl}
                      alt=""
                      fill
                      sizes="48px"
                      className="object-contain p-0.5"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-muted">
                      <ImageOff className="h-4 w-4" />
                    </span>
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  {/*
                    ⚠ სათაური ორ ხაზამდე იჭრება მხოლოდ **აქ**, სადაც ბლოკი
                    320px-ია და სია სამ ნივთს აჩვენებს. კალათის გვერდზე
                    დასახელება სრულად ჩანს — იქ საჩუქრის ნაწილი
                    გადაწყვეტილებაზე მოქმედებს.
                  */}
                  <span className="line-clamp-2 block text-xs leading-snug text-body">
                    {t(line.title, locale)}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {line.qty} × {formatPrice(line.unitPrice, locale)}
                  </span>
                </span>

                <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-ink">
                  {formatPrice(line.lineTotal, locale)}
                </span>
              </li>
            ))}
          </ul>

          {hidden > 0 && (
            <p className="mt-2 text-xs text-muted">
              {s.cart.previewMore.replace("{n}", String(hidden))}
            </p>
          )}

          <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-border pt-3">
            <span className="text-xs text-muted">{s.cart.previewSubtotal}</span>
            <span className="text-lg font-semibold tracking-tight text-ink">
              {formatPrice(data.subtotal, locale)}
            </span>
          </div>

          <div className="mt-3 space-y-2">
            <Link
              href={`/${locale}/checkout`}
              onClick={onClose}
              className="block rounded-md bg-accent px-4 py-2.5 text-center text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
            >
              {s.cart.checkout}
            </Link>
            <Link
              href={`/${locale}/cart`}
              onClick={onClose}
              className="block rounded-md border border-border px-4 py-2 text-center text-sm font-medium text-body transition-colors hover:border-accent hover:text-accent"
            >
              {s.cart.title}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
