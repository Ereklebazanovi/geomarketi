"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { doc, onSnapshot } from "firebase/firestore";
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { REGION_NAMES } from "@/content/regions";
import {
  CREDO_CABINET_URL,
  formatMoment,
  needsDispatch,
  orderTone,
  ORDER_STATUS_LABEL,
  paymentTone,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
} from "@/lib/admin-labels";
import CredoLogo from "@/components/payments/CredoLogo";
import { useAuth } from "@/lib/auth-context";
import { db } from "@/lib/firebase";
import { t } from "@/lib/i18n";
import { amountsDiffer } from "@/lib/money";
import { formatGeorgianPhone, toTelHref } from "@/lib/phone";
import type { Order } from "@/types";

/**
 * შეკვეთის ბარათი პანელში.
 *
 * ⚠ ერთი დოკუმენტის მსმენელი — სტატუსი პოლინგის შემდეგ გვერდის განახლების
 * გარეშე უნდა შეიცვალოს. ეს ერთი წაკითხვაა და კვოტას არ ტვირთავს.
 *
 * ⚠ ჩაწერა აქედან **შეუძლებელია**: `firestore.rules`-ით `orders`-ზე
 * `write: if false` ადმინისთვისაც. ყველა მოქმედება `/api/admin/*`-ზე
 * გადის `verifyAdmin`-ით — პროდუქტებისგან განსხვავებით, სადაც პანელი
 * პირდაპირ წერს.
 */

function formatGel(value: number): string {
  return `${value.toLocaleString("ka-GE", { maximumFractionDigits: 2 })} ₾`;
}

function millis(value: unknown): number {
  if (typeof value === "number") return value;
  return (value as { toMillis?: () => number })?.toMillis?.() ?? 0;
}

export default function OrderDetail({ orderId }: { orderId: string }) {
  const { getIdToken } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    return onSnapshot(
      doc(db, "orders", orderId),
      (snap) => {
        setOrder(snap.exists() ? ({ id: snap.id, ...snap.data() } as Order) : null);
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, [orderId]);

  async function checkStatus() {
    setChecking(true);
    setMessage("");

    try {
      const token = await getIdToken();
      if (!token) {
        setMessage("სესია ამოიწურა — შედი ხელახლა.");
        return;
      }

      const res = await fetch(`/api/admin/orders/${orderId}/check-status`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setMessage(data?.error ?? "შემოწმება ვერ შესრულდა.");
        return;
      }

      /*
        ბაზის ცვლილებას მსმენელი თავად წამოიღებს — აქ მხოლოდ იმას ვამბობთ,
        რა მოხდა, რომ მენეჯერს „დავაჭირე და არაფერი შეიცვალა" არ დარჩეს.
      */
      if (data?.kind === "updated") setMessage(`სტატუსი განახლდა: ${data.from} → ${data.to}`);
      else if (data?.kind === "unchanged") setMessage("სტატუსი არ შეცვლილა.");
      else if (data?.kind === "skipped") setMessage(`გამოტოვებულია: ${data.reason}`);
      else if (data?.kind === "failed") setMessage(`ბანკს ვერ დავუკავშირდით: ${data.message}`);
    } catch {
      setMessage("შემოწმება ვერ შესრულდა.");
    } finally {
      setChecking(false);
    }
  }

  /**
   * ახალი გადახდის ბმული (ახალი `orderCode`).
   *
   * ⚠ `confirm` სავალდებულოა: ეს ღილაკი ბანკში **ახალ საკრედიტო
   * განაცხადს** ქმნის კონკრეტულ ადამიანზე. შემთხვევითი დაწკაპუნება
   * მყიდველს ზედმეტ ჩანაწერს გაუკეთებდა კრედოს ბაზაში.
   */
  async function retryPayment() {
    if (!window.confirm("ბანკში შეიქმნება ახალი განაცხადი ახალი კოდით. გავაგრძელო?")) return;

    setRetrying(true);
    setMessage("");

    try {
      const token = await getIdToken();
      if (!token) {
        setMessage("სესია ამოიწურა — შედი ხელახლა.");
        return;
      }

      const res = await fetch(`/api/admin/orders/${orderId}/retry`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setMessage(data?.error ?? "ვერ შესრულდა.");
        return;
      }

      if (data?.kind === "redirect") setMessage(`ახალი ბმული შეიქმნა: ${data.externalOrderCode}`);
      else if (data?.kind === "unavailable") setMessage(`ვერ მოხერხდა: ${data.reason}`);
      else if (data?.kind === "not_needed") setMessage("ამ შეკვეთას გარე გადახდა არ სჭირდება.");
      else if (data?.kind === "failed") setMessage(`ბანკს ვერ დავუკავშირდით: ${data.message}`);
    } catch {
      setMessage("ვერ შესრულდა.");
    } finally {
      setRetrying(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-3xl">
        <BackLink />
        <p className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center text-sm text-body">
          შეკვეთა ვერ მოიძებნა.
        </p>
      </div>
    );
  }

  const payment = order.payment ?? ({} as Order["payment"]);
  const stock = order.stock ?? ({} as Order["stock"]);
  const items = Array.isArray(order.items) ? order.items : [];
  const events = Array.isArray(payment.events) ? payment.events : [];
  const attempts = Array.isArray(payment.attempts) ? payment.attempts : [];

  const dispatch = needsDispatch(payment.status, order.orderStatus);

  /*
    ⚠ ბანკის თანხა ჩვენსას არ ემთხვევა — ეს ყველაზე მძიმე შეუსაბამობაა,
    რაც შეიძლება მოხდეს: ბანკი სხვა თანხას აფინანსებს, ჩვენ კი სხვას
    ვგზავნით. გამოსწორება მხოლოდ განაცხადის გაუქმებით შეიძლება.
  */
  const amountMismatch =
    typeof payment.providerAmount === "number" &&
    amountsDiffer(payment.providerAmount, order.subtotal);

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink />

      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-mono text-xl font-semibold text-ink">{order.orderNumber}</h1>
          <p className="mt-1 text-sm text-muted">{formatMoment(millis(order.createdAt))}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <span className={`rounded px-2 py-1 text-xs font-medium ${orderTone(order.orderStatus)}`}>
            {ORDER_STATUS_LABEL[order.orderStatus]}
          </span>
          <span className={`rounded px-2 py-1 text-xs font-medium ${paymentTone(payment.status)}`}>
            {PAYMENT_STATUS_LABEL[payment.status]}
          </span>
        </div>
      </header>

      {/*
        ⚠ ეს ბანერი სამოქმედო ბანერია: კლიენტმა ხელშეკრულება ხელი მოაწერა
        და საქონელი უნდა გაიგზავნოს.

        ⚠ ტექსტი შეიცვალა 2026-09-17-ს, თინათინ კაპანაძის (კრედო) პასუხის
        შემდეგ: „მას შემდეგ რაც კლიენტი დაადასტურებს დამტკიცებულ
        განვადებას, ავტოდელივერი იქნება ჩართული და თანხაც დაგერიცხებათ".
        ანუ კაბინეტში ხელით მონიშვნა **სავალდებულო აღარ არის**.

        ⚠ კაბინეტის ბმული განზრახ დარჩა. ავტოდელივერი ბანკის მხარეს
        ჩართული პარამეტრია და ჩვენ მას ვერ ვამოწმებთ — თუ ის ოდესმე
        გამოირთო, თანხის არჩარიცხვა მხოლოდ კვირების შემდეგ გამოჩნდებოდა.
        შეხსენების სრულად მოხსნა ამ ჩუმ რისკს დაუცველად ტოვებდა.
      */}
      {dispatch && (
        <div className="mb-5 rounded-lg border border-warning bg-warning-soft p-4">
          <div className="flex gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div>
              <p className="text-sm font-semibold text-ink">
                ხელშეკრულება ხელმოწერილია — ნივთი უნდა გაიგზავნოს
              </p>
              <p className="mt-1 text-sm text-body">
                ბანკის დადასტურებით ავტოდელივერი ჩართულია: თანხა ხელმოწერის შემდეგ
                ავტომატურად ირიცხება და კაბინეტში ხელით მონიშვნა საჭირო არ არის.
              </p>
              <p className="mt-1 text-sm text-muted">
                თუ თანხა მოსალოდნელ ვადაში არ ჩაირიცხა, გადაამოწმე კაბინეტში.
              </p>
              <a
                href={CREDO_CABINET_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
              >
                კაბინეტის გახსნა
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ── შემადგენლობა ── */}
      <Card title="შემადგენლობა">
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.productId} className="flex justify-between gap-3 text-sm">
              <span className="min-w-0 text-body">
                <Link
                  href={`/ka/products/${item.slug}`}
                  target="_blank"
                  className="hover:text-accent"
                >
                  {t(item.title, "ka")}
                </Link>
                <span className="text-muted">
                  {" "}
                  × {item.qty} · {formatGel(item.unitPrice)}
                  {item.sku && ` · ${item.sku}`}
                </span>
              </span>
              <span className="shrink-0 font-medium text-ink">{formatGel(item.lineTotal)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
          <Line label="ნივთების ჯამი" value={formatGel(order.subtotal)} />
          <Line
            label="მიწოდება"
            value={order.deliveryFeePending ? "დასაზუსტებელი" : formatGel(order.deliveryFee)}
          />
          <div className="flex justify-between pt-1 text-base font-semibold text-ink">
            <span>ჯამი</span>
            <span>{formatGel(order.total)}</span>
          </div>
        </div>

        {order.deliveryFeePending && (
          <p className="mt-2 text-xs text-warning">
            ⚠ მიწოდების ღირებულება შეთანხმებული არ არის — მყიდველს უნდა დაუდასტურო.
          </p>
        )}
      </Card>

      {/* ── მყიდველი და მიწოდება ── */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Card title="მყიდველი">
          <dl className="space-y-1 text-sm">
            <Line label="სახელი" value={order.customer?.name ?? "—"} />
            <Line
              label="ტელეფონი"
              value={
                <a
                  href={toTelHref(order.customer?.phone ?? "")}
                  className="text-accent hover:underline"
                >
                  {formatGeorgianPhone(order.customer?.phone ?? "")}
                </a>
              }
            />
            {order.customer?.email && <Line label="ელფოსტა" value={order.customer.email} />}
            <Line label="ენა" value={order.customer?.locale ?? "—"} />
            <Line label="წესების რედაქცია" value={order.customer?.termsVersion || "—"} />
          </dl>
        </Card>

        <Card title="მიწოდება">
          <dl className="space-y-1 text-sm">
            <Line
              label="რეგიონი"
              value={order.delivery?.region ? t(REGION_NAMES[order.delivery.region], "ka") : "—"}
            />
            <Line label="ქალაქი" value={order.delivery?.city || "—"} />
            <Line label="მისამართი" value={order.delivery?.address || "—"} />
            {order.delivery?.comment && <Line label="კომენტარი" value={order.delivery.comment} />}
          </dl>
        </Card>
      </div>

      {/* ── გადახდა ── */}
      {/*
        ⚠ ლოგო პროვაიდერის მიხედვით და არა მეთოდის: როცა მეორე ბანკი
        დაემატება, აქ მისი ლოგო უნდა გამოჩნდეს და არა კრედოსი.
      */}
      <Card
        title="გადახდა"
        badge={payment.providerId === "credo" ? <CredoLogo height={16} alt="კრედო ბანკი" /> : null}
      >
        {/*
          ⚠ **ორი დონე: მენეჯერისთვის და გამართვისთვის.**

          ბარათს ცხრა ველი ჰქონდა ერთ სიაში — პროვაიდერის იდენტიფიკატორი,
          ბანკის ნედლი კოდი, პოლინგის დროები — და მთავარი (მეთოდი, თანხა,
          მარაგი) მათ შორის იკარგებოდა. მენეჯერი დღეში ათჯერ ხსნის ამ
          ეკრანს და ტექნიკური ველები მას არასოდეს სჭირდება; გამართვისას
          კი პირიქით — მხოლოდ ისინი სჭირდება.

          ⚠ `<details>` და არა `useState`: მდგომარეობა ბრაუზერისაა,
          კლავიატურით ისედაც მუშაობს და ერთი client-კომპონენტით ნაკლები.
        */}
        <dl className="space-y-1 text-sm">
          <Line label="მეთოდი" value={PAYMENT_METHOD_LABEL[payment.method]} />
          {/*
            ⚠ ბანკის ციფრი და ჩვენი ციფრი ერთმანეთის გვერდით. შეუსაბამობა
            იმას ნიშნავს, რომ ბანკმა სხვა თანხა დააფინანსა, ვიდრე ჩვენ
            ვგულისხმობდით — ეს საქონლის გაგზავნამდე უნდა გამოჩნდეს.
          */}
          <Line
            label="ბანკში დარეგისტრირებული"
            value={
              payment.providerAmount === null || payment.providerAmount === undefined ? (
                "—"
              ) : amountMismatch ? (
                <span className="font-semibold text-danger">
                  {formatGel(payment.providerAmount)} ≠ {formatGel(order.subtotal)}
                </span>
              ) : (
                formatGel(payment.providerAmount)
              )
            }
          />
          <Line
            label="მარაგი"
            value={
              stock.state === "reserved"
                ? `დარეზერვებული${stock.reservedUntil ? ` (${formatMoment(stock.reservedUntil)}-მდე)` : ""}`
                : stock.state === "committed"
                  ? "ჩამოჭრილი"
                  : `დაბრუნებული${stock.releaseReason ? ` (${stock.releaseReason})` : ""}`
            }
          />
        </dl>

        {/*
          ⚠ თანხის შეუსაბამობაზე ბლოკი **თავიდანვე ღიაა**: სწორედ მაშინ
          სჭირდება ადამიანს ბანკის კოდი და ბოლო შემოწმების დრო.
        */}
        <details open={amountMismatch} className="mt-3 border-t border-border pt-3">
          <summary className="cursor-pointer text-xs text-muted transition-colors hover:text-ink">
            ტექნიკური დეტალები
          </summary>

          <dl className="mt-2 space-y-1 text-sm">
            <Line label="პროვაიდერი" value={payment.providerId ?? "—"} />
            <Line label="ბანკის კოდი" value={payment.externalOrderCode ?? "—"} />
            <Line label="ბანკის სტატუსი" value={String(payment.providerStatus ?? "—")} />
            <Line
              label="საკომისიო"
              value={payment.feeRate ? `${(payment.feeRate * 100).toFixed(1)}%` : "—"}
            />
            <Line label="ბოლო შემოწმება" value={formatMoment(payment.checkedAt ?? 0)} />
            <Line
              label="შემდეგი შემოწმება"
              value={payment.pollNextAt ? formatMoment(payment.pollNextAt) : "აღარ მოწმდება"}
            />
          </dl>
        </details>

        {payment.redirectUrl && (
          <a
            href={payment.redirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-sm text-accent hover:underline"
          >
            ბანკის გვერდი
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            onClick={checkStatus}
            disabled={checking}
            className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
            სტატუსის შემოწმება
          </button>

          {/*
            ⚠ მხოლოდ განვადებაზე: კურიერთან გადახდას ბანკის ბმული არ აქვს.
            თავად დაშვებულობას სერვერი წყვეტს — აქ უბრალოდ არ ვხატავთ იქ,
            სადაც აზრი არ აქვს.
          */}
          {payment.method === "installment" && (
            <button
              onClick={retryPayment}
              disabled={retrying}
              className="inline-flex items-center gap-2 rounded-md border border-border-strong px-4 py-2 text-sm font-medium text-body transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
            >
              <Link2 className={`h-4 w-4 ${retrying ? "animate-pulse" : ""}`} />
              ახალი ბმული
            </button>
          )}

          <Link
            href={`/ka/orders/${order.publicToken}`}
            target="_blank"
            className="text-sm text-muted hover:text-accent"
          >
            მყიდველის გვერდი
          </Link>
        </div>

        {message && <p className="mt-2 text-sm text-body">{message}</p>}
      </Card>

      {/* ── მცდელობები ── */}
      {/*
        ⚠ მცდელობები და ჟურნალი განზრახ **დაკეცილია**: ისინი აუდიტისთვისაა
        და არა ყოველდღიური მუშაობისთვის. სათაურში რაოდენობა წერია, ანუ
        გახსნის გარეშეც ჩანს, არის თუ არა იქ რამე საინტერესო.
      */}
      {attempts.length > 0 && (
        <CollapsibleCard title={`ბანკში გაგზავნის მცდელობები (${attempts.length})`}>
          <ul className="space-y-1.5 text-sm">
            {attempts.map((attempt, i) => (
              <li key={`${attempt.externalOrderCode}-${i}`} className="flex justify-between gap-3">
                <span className="font-mono text-body">{attempt.externalOrderCode}</span>
                <span className="text-muted">
                  {formatGel(attempt.amount)} · {formatMoment(attempt.createdAt)}
                  {attempt.redirectUrl ? "" : " · ბმული არ მივიღეთ"}
                </span>
              </li>
            ))}
          </ul>
        </CollapsibleCard>
      )}

      {/* ── აუდიტის ჟურნალი ── */}
      <CollapsibleCard title={`გადახდის ისტორია (${events.length})`}>
        {events.length === 0 ? (
          <p className="text-sm text-muted">ჩანაწერი არ არის.</p>
        ) : (
          <ul className="space-y-2">
            {/*
              ⚠ ბოლო ჩანაწერი ზემოთ: გამართვისას ყოველთვის ბოლო პასუხი
              გვაინტერესებს და არა პირველი.
            */}
            {[...events].reverse().map((event, i) => (
              <li key={`${event.at}-${i}`} className="border-l-2 border-border pl-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-ink">{PAYMENT_STATUS_LABEL[event.status]}</span>
                  <span className="text-xs text-muted">{formatMoment(event.at)}</span>
                  <span className="rounded bg-surface-alt px-1.5 py-0.5 text-xs text-muted">
                    {event.source}
                  </span>
                  {event.providerStatus !== undefined && (
                    <span className="text-xs text-muted">კოდი {String(event.providerStatus)}</span>
                  )}
                </div>
                {event.note && <p className="mt-0.5 text-xs text-muted">{event.note}</p>}
                {event.raw && (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-xs text-muted hover:text-ink">
                      ბანკის ნედლი პასუხი
                    </summary>
                    <pre className="mt-1 overflow-x-auto rounded bg-surface-alt p-2 text-xs text-body">
                      {event.raw}
                    </pre>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </CollapsibleCard>
    </div>
  );
}

/**
 * დასაკეცი ბარათი.
 *
 * ⚠ `<details>` და არა `useState`: მდგომარეობა ბრაუზერისაა, კლავიატურით
 * ისედაც მუშაობს, და ერთი გამოწერით ნაკლებია React-ის ხეში.
 */
function CollapsibleCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="mb-3 rounded-lg border border-border bg-surface p-4">
      <summary className="cursor-pointer text-sm font-semibold text-ink transition-colors hover:text-accent">
        {title}
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

function BackLink() {
  return (
    <Link
      href="/admin/orders"
      className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-accent"
    >
      <ArrowLeft className="h-4 w-4" />
      შეკვეთები
    </Link>
  );
}

function Card({
  title,
  badge = null,
  children,
}: {
  title: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-3 rounded-lg border border-border bg-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {badge}
      </div>
      {children}
    </section>
  );
}

function Line({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className="text-right text-body">{value}</span>
    </div>
  );
}
