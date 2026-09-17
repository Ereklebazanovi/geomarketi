import Image from "next/image";
import Link from "next/link";
import { ImageOff } from "lucide-react";
import { formatPrice, t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import type { Locale, Product } from "@/types";

/**
 * პროდუქტის ბარათი — მკვრივი ბადისთვის.
 *
 * მომხმარებელი 400 პროდუქტს ადარებს, ამიტომ ფასი ყოველთვის ბარათის ბოლოშია,
 * ერთ ხაზზე, ერთსა და იმავე ადგილას.
 *
 * ⚠ სათაური **სამ** ხაზამდე ჩანს (`line-clamp-2-fixed`, `app/globals.css`).
 * ორი იყო, სანამ არ აღმოჩნდა, რომ ფაუნდერები სათაურშივე წერენ
 * „+ საჩუქრად მოყვება …" — ანუ სწორედ ის ნაწილი იჭრებოდა, რომელიც ყიდის.
 * სიმაღლე მაინც ფიქსირებულია, თორემ ბადეში რიგები „იცურებდა".
 *
 * ⚠ **სერვერული კომპონენტია და ასეთადვე უნდა დარჩეს.** კალათის
 * მდგომარეობის ჩვენება (მაგ. „კალათაშია") `useCart()`-ს მოითხოვდა და
 * ბადის ყოველ ბარათს client კომპონენტად აქცევდა — 400-პროდუქტიან
 * კატალოგზე ეს პირდაპირ TBT-ს ურტყამს, რაც `docs/status.md`-ით ამ
 * საიტის ერთადერთი სუსტი წერტილია.
 */
export default function ProductCard({
  product,
  locale,
  priority = false,
}: {
  product: Product;
  locale: Locale;
  /** პირველი ეკრანის ბარათებზე true — LCP-სთვის */
  priority?: boolean;
}) {
  const s = strings(locale);
  const title = t(product.title, locale);
  const image = product.images[0];

  const hasDiscount =
    product.price !== null &&
    product.oldPrice !== null &&
    product.oldPrice !== undefined &&
    product.oldPrice > product.price;

  const discountPercent = hasDiscount
    ? Math.round((1 - product.price! / product.oldPrice!) * 100)
    : 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-md border border-border bg-surface shadow-card transition-shadow hover:shadow-card-hover">
      <Link href={`/${locale}/products/${product.slug}`} className="relative aspect-square bg-surface">
        {image ? (
          <Image
            src={image}
            alt={title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-contain p-2 transition-transform duration-300 group-hover:scale-105"
            priority={priority}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-muted">
            <ImageOff className="h-6 w-6" />
          </span>
        )}

        {hasDiscount && (
          <span className="absolute left-2 top-2 rounded-sm bg-danger px-1.5 py-0.5 text-2xs font-semibold text-white">
            -{discountPercent}%
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3">
        {product.brand && (
          <p className="text-2xs uppercase tracking-wide text-muted">{product.brand}</p>
        )}

        <h3 className="mt-1">
          <Link
            href={`/${locale}/products/${product.slug}`}
            /* სრული დასახელება კურსორის შეჩერებაზე — სამ ხაზზე გრძელისთვის */
            title={title}
            className="line-clamp-2-fixed text-sm text-ink transition-colors hover:text-accent"
          >
            {title}
          </Link>
        </h3>

        <p
          className={`mt-1 text-xs ${product.inStock ? "text-success" : "text-muted"}`}
        >
          {product.inStock ? s.product.inStock : s.product.outOfStock}
        </p>

        <div className="mt-auto flex items-baseline gap-2 pt-3">
          {product.isNegotiable || product.price === null ? (
            <span className="text-sm font-medium text-body">{s.product.priceOnRequest}</span>
          ) : (
            <>
              <span className="text-lg font-semibold text-ink">
                {formatPrice(product.price, locale)}
              </span>
              {hasDiscount && (
                <span className="text-xs text-muted line-through">
                  {formatPrice(product.oldPrice!, locale)}
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
