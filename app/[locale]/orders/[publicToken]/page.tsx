import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { REGION_NAMES } from "@/content/regions";
import CredoLogo from "@/components/payments/CredoLogo";
import { formatGeorgianPhone } from "@/lib/phone";
import { formatPrice, isLocale, t } from "@/lib/i18n";
import { getOrderByPublicToken } from "@/lib/order-data";
import { bankHasNoRecord } from "@/lib/order-status";
import { strings } from "@/lib/ui-strings";
import {
  DEFAULT_LOCALE,
  TERMINAL_PAYMENT_STATUSES,
  type Locale,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "@/types";

/**
 * შეკვეთის საჯარო გვერდი.
 *
 * ⚠ ეს გვერდი იმიტომ არსებობს, რომ **კრედოს ინტეგრაციას უკან დაბრუნება
 * არ აქვს**: დოკუმენტაციაში არც `returnUrl` წერია და არც `callbackUrl`.
 * კლიენტი ბანკში მიდის და აღარ ბრუნდება — ანუ „წარმატების გვერდი"
 * პრინციპში ვერ იარსებებს. სამაგიეროდ არსებობს ეს მისამართი, რომელიც
 * წერილშიც მიდის და მდგომარეობას ნებისმიერ დროს აჩვენებს.
 *
 * ⚠ ქეშირება გამორთულია: სტატუსი ბანკის პოლინგით იცვლება და ვიზიტორი
 * გვერდს სწორედ განახლებისთვის ხსნის.
 *
 * ⚠ წვდომა მხოლოდ ტოკენით. `orders` Firestore-ის წესებით ვიზიტორისთვის
 * სრულად დახურულია, ანუ ეს გამოუცნობი სტრიქონი ერთადერთი ბარიერია —
 * იხ. `types/index.ts` → `Order.publicToken`.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/orders/[publicToken]">): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;

  return {
    title: strings(locale).order.title.replace("{n}", ""),
    // პირადი გვერდია — ინდექსში არასოდეს
    robots: { index: false, follow: false },
  };
}

/** `2026-09-16 14:32` — ICU-ს განსხვავებების გარეშე, ყველა ენაზე ერთნაირად. */
function formatMoment(ms: number): string {
  if (!ms) return "—";
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * ⚠ `bankHasNoRecord` აქაც მოწმდება და არა მხოლოდ პანელში: `pending`
 * ორ სრულიად სხვადასხვა რამეს ნიშნავს, და მყიდველისთვის განსხვავება
 * უფრო მნიშვნელოვანია, ვიდრე ჩვენთვის — მას უნდა იცოდეს, რომ ბანკში
 * განაცხადი ჯერ არ შექმნილა და გაგრძელება მასზეა.
 */
function paymentLabel(
  status: PaymentStatus,
  method: PaymentMethod,
  providerStatus: string | number | null,
  locale: Locale,
): string {
  const s = strings(locale).order;

  if (bankHasNoRecord(method, status, providerStatus)) return s.payNotReceived;
  const map: Record<PaymentStatus, string> = {
    pending: s.payPending,
    action_required: s.payActionRequired,
    approved: s.payApproved,
    committed: s.payCommitted,
    settled: s.paySettled,
    declined: s.payDeclined,
    cancelled: s.payCancelled,
    expired: s.payExpired,
    refunded: s.payRefunded,
  };
  return map[status];
}

function orderLabel(status: OrderStatus, locale: Locale): string {
  const s = strings(locale).order;
  const map: Record<OrderStatus, string> = {
    new: s.statusNew,
    confirmed: s.statusConfirmed,
    shipped: s.statusShipped,
    completed: s.statusCompleted,
    cancelled: s.statusCancelled,
    abandoned: s.statusAbandoned,
  };
  return map[status];
}

export default async function OrderPage({ params }: PageProps<"/[locale]/orders/[publicToken]">) {
  const { locale: raw, publicToken } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  const order = await getOrderByPublicToken(publicToken);
  if (!order) notFound();

  /*
    ბანკში დაუსრულებელ განაცხადზე დაბრუნება მხოლოდ მაშინ აქვს აზრი, თუ
    ბმული არსებობს და გადახდა ჯერ არ დასრულებულა — დასრულებულზე ბანკის
    გვერდი მხოლოდ დააბნევდა.
  */
  const canContinue =
    Boolean(order.payment.redirectUrl) &&
    !(TERMINAL_PAYMENT_STATUSES as readonly string[]).includes(order.payment.status);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display mb-1 text-2xl text-ink lg:text-3xl">
        {s.order.title.replace("{n}", order.orderNumber)}
      </h1>
      <p className="mb-6 text-sm text-muted">
        {s.order.placedAt}: {formatMoment(order.createdAt)}
      </p>

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <Box
          label={s.order.paymentStatus}
          value={paymentLabel(
            order.payment.status,
            order.payment.method,
            order.payment.providerStatus,
            locale,
          )}
          /*
            ⚠ ბანკის ლოგო მხოლოდ განვადებაზე. მყიდველი ამ გვერდს სწორედ
            იმისთვის ხსნის, რომ გაიგოს, სად დგას მისი განაცხადი — ლოგო
            ერთი შეხედვით პასუხობს „ვისთან მაქვს საქმე".
          */
          badge={
            order.payment.method === "installment" ? (
              <CredoLogo height={18} alt={s.checkout.installmentBank} />
            ) : null
          }
        />
        <Box label={s.order.orderStatus} value={orderLabel(order.orderStatus, locale)} />
      </div>

      {canContinue && (
        <a
          href={order.payment.redirectUrl!}
          className="mb-6 inline-block rounded-md bg-accent px-6 py-3 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
        >
          {s.order.continuePayment}
        </a>
      )}

      <section className="mb-6 rounded-md border border-border bg-surface p-5">
        <h2 className="mb-3 text-base font-medium text-ink">{s.order.items}</h2>
        <ul className="space-y-2">
          {order.items.map((item) => (
            <li key={item.productId} className="flex justify-between gap-3 text-sm">
              <span className="min-w-0 text-body">
                {t(item.title, locale)}
                <span className="text-muted"> × {item.qty}</span>
              </span>
              <span className="shrink-0 text-ink">{formatPrice(item.lineTotal, locale)}</span>
            </li>
          ))}
        </ul>

        {/*
          ⚠ მიწოდება ცალკე ხაზად: მყიდველი ამ გვერდს სწორედ იმისთვის
          ხსნის, რომ გადაამოწმოს, რა უნდა გადაიხადოს. ადრე მხოლოდ
          საბოლოო ციფრი ეწერა და ვერ ხვდებოდი, შედიოდა თუ არა მიწოდება.

          ⚠ ტექსტები `checkout`-იდან მოდის განზრახ — ეკრანსა და ამ
          გვერდზე ერთი და იგივე სიტყვა უნდა ეწეროს.
        */}
        <div className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-muted">{s.checkout.subtotal}</span>
            <span className="text-body">{formatPrice(order.subtotal, locale)}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted">{s.checkout.deliveryFee}</span>
            <span className="text-body">
              {order.deliveryFeePending
                ? s.checkout.deliveryUnknown
                : order.deliveryFee === 0
                  ? s.checkout.deliveryFree
                  : formatPrice(order.deliveryFee, locale)}
            </span>
          </div>
          <div className="flex justify-between gap-3 border-t border-border pt-1.5 text-base">
            <span className="text-body">{s.order.total}</span>
            <span className="font-semibold text-ink">{formatPrice(order.total, locale)}</span>
          </div>
        </div>

        {order.deliveryFeePending ? (
          <p className="mt-1.5 text-sm text-muted">{s.order.deliveryPendingNote}</p>
        ) : (
          /*
            ⚠ მხოლოდ მაშინ, როცა გადასახდელი სხვაობა მართლა არსებობს:
            კურიერთან გადახდაზე ყველაფერი ერთად მოდის, უფასო მიწოდებაზე
            კი გასაფრთხილებელი არაფერია.
          */
          order.payment.method !== "cash_on_delivery" &&
          order.deliveryFee > 0 && (
            <p className="mt-1.5 text-sm text-muted">{s.order.deliverySeparateNote}</p>
          )
        )}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Box label={s.order.customer} value={`${order.customer.name}, ${formatGeorgianPhone(order.customer.phone)}`} />
        <Box
          label={s.order.delivery}
          value={[
            order.delivery.region ? t(REGION_NAMES[order.delivery.region], locale) : "",
            order.delivery.city,
            order.delivery.address,
          ]
            .filter(Boolean)
            .join(", ")}
        />
      </section>

      <Link
        href={`/${locale}/catalog`}
        className="mt-6 inline-block text-sm text-muted hover:text-accent"
      >
        {s.cart.emptyCta}
      </Link>
    </div>
  );
}

function Box({
  label,
  value,
  badge = null,
}: {
  label: string;
  value: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        {badge}
      </div>
      <p className="mt-0.5 text-base text-ink">{value}</p>
    </div>
  );
}
