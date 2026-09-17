"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { strings } from "@/lib/ui-strings";
import type { Locale } from "@/types";

/**
 * კალათის ღილაკი ნიშნულით.
 *
 * ⚠ ცალკე კომპონენტია და არა ნავიგაციის ნაწილი. მიზეზი ჰიდრატაციაა:
 * `docs/status.md`-ის მიხედვით ამ საიტის ერთადერთი სუსტი წერტილი TBT-ია
 * და მთავარი დამნაშავე სწორედ ნავიგაციაა — დიდი client კომპონენტი, ყოველ
 * გვერდზე. თუ `useCart()` პირდაპირ `Navbar`-ში დაიძახებოდა, კალათის ყოველი
 * ცვლილება მთელ ნავიგაციას ხელახლა დახატავდა. ასე გამოწერა ამ პატარა
 * კომპონენტში რჩება.
 */
export default function CartLink({ locale }: { locale: Locale }) {
  const { count, ready } = useCart();
  const s = strings(locale);

  return (
    <Link
      href={`/${locale}/cart`}
      prefetch={false}
      aria-label={s.cart.openCart}
      className="relative ml-1 rounded-md p-2 text-body transition-colors hover:bg-surface-alt hover:text-ink lg:ml-auto"
    >
      <ShoppingCart className="h-6 w-6" />

      {/*
        ⚠ `ready`-მდე ნიშნული საერთოდ არ იხატება. გვერდი პრერენდერდება,
        ანუ სერვერზე კალათა ყოველთვის ცარიელია: `ready`-ს გარეშე სავსე
        კალათის მქონე ვიზიტორი ჯერ ნიშნულის არარსებობას დაინახავდა და
        მერე მის გამოჩენას — ციმციმი ყოველ გვერდზე.
      */}
      {ready && count > 0 && (
        <span
          aria-hidden
          className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] font-medium leading-4 text-accent-ink"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
