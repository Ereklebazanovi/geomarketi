"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import CartPreview from "@/components/cart/CartPreview";
import { useCart } from "@/lib/cart-context";
import { strings } from "@/lib/ui-strings";
import type { Locale } from "@/types";

/**
 * კალათის ღილაკი ნიშნულით და მინი-პანელით.
 *
 * ⚠ ცალკე კომპონენტია და არა ნავიგაციის ნაწილი. მიზეზი ჰიდრატაციაა:
 * `docs/status.md`-ის მიხედვით ამ საიტის ერთადერთი სუსტი წერტილი TBT-ია
 * და მთავარი დამნაშავე სწორედ ნავიგაციაა — დიდი client კომპონენტი, ყოველ
 * გვერდზე. თუ `useCart()` პირდაპირ `Navbar`-ში დაიძახებოდა, კალათის ყოველი
 * ცვლილება მთელ ნავიგაციას ხელახლა დახატავდა.
 *
 * ⚠ **ცარიელი კალათა ბმულია, სავსე — ღილაკი.** ცარიელზე სანახავი
 * არაფერია და პანელის გახსნა ზედმეტი ნაბიჯი იქნებოდა; სავსეზე კი
 * პირიქით — მთელი აზრი იმაშია, რომ ნივთი *დაუყოვნებლივ* დაინახოს.
 * 2026-09-17-ის ცოცხალმა ტესტმა აჩვენა, რომ ხატულაზე პატარა ციფრი
 * საკმარისი მინიშნება არ არის: „კატალოგში დაბრუნების" შემდეგ მყიდველს
 * ეგონა, ნივთი დაკარგა.
 */

/** ხატულის სტილი — ბმულსაც და ღილაკსაც ერთი და იგივე. */
const ICON = "relative block rounded-md p-2 text-body transition-colors hover:bg-surface-alt hover:text-ink";

export default function CartLink({ locale }: { locale: Locale }) {
  const { count, ready } = useCart();
  const s = strings(locale);

  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  /*
    ⚠ ღილაკის ბმული პანელს გადაეცემა: გარეთ დაწკაპუნების მსმენელი
    სწორედ ამ კვანძს უნდა გამორიცხავდეს. მის გარეშე იმავე დაწკაპუნებაზე
    პანელი ჯერ იხურებოდა, მერე ღილაკი ისევ ხსნიდა — ანუ ვერასოდეს
    დაიხურებოდა.
  */
  const triggerRef = useRef<HTMLButtonElement>(null);

  /* ── ცარიელი: პირდაპირ კალათაზე ── */
  if (!ready || count === 0) {
    return (
      <Link
        href={`/${locale}/cart`}
        prefetch={false}
        aria-label={s.cart.openCart}
        className={`${ICON} ml-1 lg:ml-auto`}
      >
        <ShoppingCart className="h-6 w-6" />
      </Link>
    );
  }

  /* ── სავსე: პანელი ── */
  return (
    /*
      ⚠ `relative` კონტეინერზე: პანელი სწორედ ამას ეკიდება და არა
      40-პიქსელიან ღილაკს.
    */
    <div className="relative ml-1 lg:ml-auto">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        /*
          ⚠ რაოდენობა `aria-label`-შია: ვიზუალური ნიშნული `aria-hidden`-ია,
          ანუ ეკრანის წამკითხველისთვის ციფრი მხოლოდ აქ არსებობს.
        */
        aria-label={`${s.cart.openCart} — ${count}`}
        className={ICON}
      >
        <ShoppingCart className="h-6 w-6" />

        <span
          aria-hidden
          /*
            ⚠ ნიშნული განზრახ **მწვანეა და არა ნარინჯისფერი**. ნარინჯისფერი
            ამ საიტზე მოქმედების ფერია (ყველა მთავარი ღილაკი), ანუ ხატულაზე
            ის იმავე ფონში იკარგებოდა. მწვანე „უკვე გაქვს"-ს ამბობს.

            ⚠ `ring-surface` ნიშნულს ხატულისგან მიჯნავს — მის გარეშე ციფრი
            კალათის ხაზებს ედებოდა და პატარა ეკრანზე ვერ იკითხებოდა.

            ⚠ `key={count}` ანიმაციას ყოველ ცვლილებაზე თავიდან უშვებს:
            React ელემენტს ახალ ინსტანციად აღიქვამს და CSS-ის ანიმაცია
            ხელახლა ირთვება.
          */
          key={count}
          className="cart-badge-pop absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-success-strong px-1 text-[11px] font-bold leading-none text-white ring-2 ring-surface"
        >
          {count > 99 ? "99+" : count}
        </span>
      </button>

      {open && <CartPreview locale={locale} triggerRef={triggerRef} onClose={close} />}
    </div>
  );
}
