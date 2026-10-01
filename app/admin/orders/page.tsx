"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { AlertTriangle, Inbox, Loader2, PackageCheck, Search, X } from "lucide-react";
import OrdersExport from "@/components/admin/OrdersExport";
import { db } from "@/lib/firebase";
import { hasPaymentConflict, needsDispatch } from "@/lib/order-status";
import { formatGeorgianPhone, toStoredPhone } from "@/lib/phone";
import {
  formatMoment,
  orderTone,
  ORDER_STATUS_LABEL,
  paymentTone,
  PAYMENT_METHOD_LABEL,
  paymentStatusLabel,
} from "@/lib/admin-labels";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/types";

/**
 * შეკვეთების სია.
 *
 * ⚠ `limit(30)` სავალდებულოა. ლიმიტის გარეშე real-time მსმენელი მთელ
 * კოლექციას იკითხავს და პანელის ყოველი გახსნა Firestore-ის კვოტას ჭამს —
 * 2026-08-19-ს ამ პროექტში დღიური ლიმიტი სწორედ ასე ამოიწურა და საიტი
 * ვერ განთავსდა (docs/status.md).
 *
 * ⚠ ძებნა ჯერ **ადგილზე** მუშაობს ჩატვირთულ სიაზე (უფასოა) და მხოლოდ
 * მაშინ მიდის ბაზამდე, თუ ადგილობრივად ვერაფერი იპოვა. ასე ყოველი ასო
 * მოთხოვნას არ იწვევს.
 */

type Row = {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  total: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  /**
   * რომელ გადახდის სტატუსზე დაიხურა შეუსაბამობის ბანერი.
   *
   * ⚠ სიაშიც საჭიროა და არა მხოლოდ შეკვეთის ბარათში: დახურული
   * შეუსაბამობა აქაც არ უნდა ჩანდეს, თორემ მრიცხველი მუდმივად წითლად
   * იდგებოდა და ყურადღებას სწრაფად დაკარგავდა.
   */
  ackedPaymentStatus: PaymentStatus | null;
  /** ბანკის ნედლი კოდი; `null` = ბანკს ჩანაწერი არ აქვს (იხ. `bankHasNoRecord`) */
  providerStatus: string | number | null;
  createdAt: number;
};

const LIST_LIMIT = 30;
const SEARCH_LIMIT = 10;

function toRow(id: string, data: Record<string, unknown>): Row {
  const payment = (data.payment ?? {}) as Record<string, unknown>;
  const customer = (data.customer ?? {}) as Record<string, unknown>;

  return {
    id,
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : id,
    customerName: typeof customer.name === "string" ? customer.name : "",
    phone: typeof customer.phone === "string" ? customer.phone : "",
    total: typeof data.total === "number" ? data.total : 0,
    orderStatus: (typeof data.orderStatus === "string" ? data.orderStatus : "new") as OrderStatus,
    paymentStatus: (typeof payment.status === "string" ? payment.status : "pending") as PaymentStatus,
    paymentMethod: (typeof payment.method === "string"
      ? payment.method
      : "cash_on_delivery") as PaymentMethod,
    providerStatus:
      typeof payment.providerStatus === "string" || typeof payment.providerStatus === "number"
        ? payment.providerStatus
        : null,
    ackedPaymentStatus:
      typeof (data.conflictAck as Record<string, unknown> | undefined)?.paymentStatus === "string"
        ? (((data.conflictAck as Record<string, unknown>).paymentStatus as PaymentStatus) ?? null)
        : null,
    createdAt:
      typeof data.createdAt === "number"
        ? data.createdAt
        : ((data.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0),
  };
}

function formatGel(value: number): string {
  return `${value.toLocaleString("ka-GE", { maximumFractionDigits: 2 })} ₾`;
}

type Tab = "dispatch" | "conflict" | "all" | OrderStatus;

export default function AdminOrdersPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("dispatch");

  const [term, setTerm] = useState("");
  const [found, setFound] = useState<Row[] | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const q = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(LIST_LIMIT));
    return onSnapshot(
      q,
      (snap) => {
        setRows(snap.docs.map((d) => toRow(d.id, d.data())));
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, []);

  const dispatchCount = rows.filter((r) => needsDispatch(r.paymentStatus, r.orderStatus)).length;

  /*
    ⚠ ფული შემოვიდა, შეკვეთა კი დახურულია — იხ. `hasPaymentConflict`.
    ეს ერთადერთი მდგომარეობაა სიაში, სადაც ზარალი უკვე დგება და არა
    მხოლოდ ემუქრება, ამიტომ ჩანართი პირველია და წითელი.

    ⚠ როგორც ყველა სხვა მრიცხველი, ესეც **ჩატვირთულ 30-ს** ეხება და არა
    მთელ ბაზას (კვოტა, იხ. ზემოთ). ამ მოცულობაზე ეს საკმარისია: ასეთი
    შეკვეთა დღეებში ჩნდება და არა თვეებში.
  */
  const conflictRows = useMemo(
    () =>
      rows.filter((r) => hasPaymentConflict(r.paymentStatus, r.orderStatus, r.ackedPaymentStatus)),
    [rows],
  );

  const visible = useMemo(() => {
    if (found) return found;
    if (tab === "all") return rows;
    if (tab === "conflict") return conflictRows;
    if (tab === "dispatch") return rows.filter((r) => needsDispatch(r.paymentStatus, r.orderStatus));
    return rows.filter((r) => r.orderStatus === tab);
  }, [rows, tab, found, conflictRows]);

  async function runSearch(raw: string) {
    const value = raw.trim();
    if (!value) {
      setFound(null);
      return;
    }

    // 1. ადგილზე — უფასოა და ჩატვირთულ სიას ფარავს
    const local = rows.filter(
      (r) =>
        r.orderNumber.toLowerCase().includes(value.toLowerCase()) ||
        r.phone.replace(/\D/g, "").includes(value.replace(/\D/g, "")) ||
        r.customerName.toLowerCase().includes(value.toLowerCase()),
    );

    if (local.length > 0) {
      setFound(local);
      return;
    }

    /*
      2. ბაზაში — მხოლოდ მაშინ, როცა ადგილზე ვერაფერი მოიძებნა.
      ორივე მოთხოვნა ერთ ველზე ტოლობაა, ანუ კომპოზიტური ინდექსი არ სჭირდება.
    */
    setSearching(true);
    try {
      const digits = value.replace(/\D/g, "");
      const q =
        digits.length >= 6 && !/^gm/i.test(value)
          ? query(
              collection(db, "orders"),
              /*
                ⚠ ნომერი ბაზაში ნორმალიზებულია (`995555123456`), ანუ
                ძებნაც იმავე ფორმაში უნდა გადავიდეს. ადრე აქ ნაკრები
                ტექსტი პირდაპირ მიდიოდა და ზუსტი დამთხვევა თითქმის
                არასოდეს ხდებოდა — ძებნა ჩუმად არაფერს პოულობდა.
              */
              where("customer.phone", "==", toStoredPhone(value)),
              limit(SEARCH_LIMIT),
            )
          : query(
              collection(db, "orders"),
              where("orderNumber", "==", value.toUpperCase()),
              limit(SEARCH_LIMIT),
            );

      const snap = await getDocs(q);
      setFound(snap.docs.map((d) => toRow(d.id, d.data())));
    } catch {
      setFound([]);
    } finally {
      setSearching(false);
    }
  }

  /*
    ⚠ ციფრი **ყველა** ტაბს აქვს და არა მხოლოდ ორს.

    ადრე „ახალი", „დადასტურებული" და დანარჩენები ციფრის გარეშე იდგა,
    „ყველა"-ს კი 1 ეწერა — მენეჯერი ხედავდა, რომ შეკვეთა არსებობს,
    მაგრამ ვერ ხვდებოდა, რომელ ტაბშია. ნული ცხადად უნდა ჩანდეს, თორემ
    „ცარიელია" და „არ ითვლება" ერთმანეთისგან არ განსხვავდება.

    ⚠ ციფრი **ჩატვირთულ სიას** ეხება (`limit(30)`) და არა მთელ ბაზას.
    სრული დათვლა ყოველ გახსნაზე კოლექციის სკანირებას მოითხოვდა —
    სწორედ ასე ამოიწურა ერთხელ Firestore-ის დღიური ლიმიტი
    (`docs/status.md`). ამიტომ სათაურშიც წერია, რომ ბოლო 30 ჩანს.
  */
  const byStatus = (status: OrderStatus) => rows.filter((r) => r.orderStatus === status).length;

  const tabs: Array<{ key: Tab; label: string; count: number; danger?: boolean }> = [
    /*
      ⚠ ჩანართი მხოლოდ მაშინ ჩნდება, როცა ნამდვილად არის რამე — მუდმივად
      მდგარი წითელი ნული ზუსტად ისევე კარგავს ყურადღებას, როგორც ცრუ
      განგაში. არჩეული რომ დარჩეს, ის ღია ჩანართზეც ჩანს, თორემ სია
      ცარიელდებოდა და მიზეზი აღარსად ეწერებოდა.
    */
    ...(conflictRows.length > 0 || tab === "conflict"
      ? [{ key: "conflict" as Tab, label: "შეუსაბამობა", count: conflictRows.length, danger: true }]
      : []),
    { key: "dispatch", label: "გასაგზავნი", count: dispatchCount },
    { key: "new", label: ORDER_STATUS_LABEL.new, count: byStatus("new") },
    { key: "confirmed", label: ORDER_STATUS_LABEL.confirmed, count: byStatus("confirmed") },
    { key: "shipped", label: ORDER_STATUS_LABEL.shipped, count: byStatus("shipped") },
    { key: "completed", label: ORDER_STATUS_LABEL.completed, count: byStatus("completed") },
    { key: "cancelled", label: ORDER_STATUS_LABEL.cancelled, count: byStatus("cancelled") },
    { key: "abandoned", label: ORDER_STATUS_LABEL.abandoned, count: byStatus("abandoned") },
    { key: "all", label: "ყველა", count: rows.length },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-5">
        <h1 className="text-xl font-semibold text-ink">შეკვეთები</h1>
        <p className="mt-1 text-sm text-muted">
          ბოლო {LIST_LIMIT} შეკვეთა. ძველის საპოვნელად გამოიყენე ძებნა ნომრით ან ტელეფონით.
        </p>
      </header>

      {/* ექსპორტი ბაზიდან პერიოდით იკითხება და ჩატვირთულ 30-ზე არ არის შეზღუდული */}
      <OrdersExport />

      {/* ── ძებნა ── */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(term);
        }}
        className="mb-4 flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              if (!e.target.value.trim()) setFound(null);
            }}
            placeholder="GM26090042 ან 555123456"
            className="w-full rounded-md border border-border bg-surface py-2 pl-9 pr-9 text-sm text-ink outline-none transition-colors focus:border-accent"
          />
          {found && (
            <button
              type="button"
              aria-label="ძებნის გასუფთავება"
              onClick={() => {
                setTerm("");
                setFound(null);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={searching}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {searching ? "..." : "ძებნა"}
        </button>
      </form>

      {!found && (
        <div className="mb-4 flex flex-wrap gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                tab === t.key
                  ? t.danger
                    ? "bg-danger-soft text-danger"
                    : "bg-accent-soft text-accent"
                  : t.danger
                    ? "text-danger hover:bg-danger-soft"
                    : "text-body hover:bg-surface-alt hover:text-ink"
              }`}
            >
              {t.label}
              {/*
                ⚠ ნული მკრთალია და არა დამალული: „0" ინფორმაციაა
                („აქ არაფერია"), არარსებობა კი კითხვა („ითვლება საერთოდ?").
              */}
              <span className={`text-xs ${t.count > 0 ? "text-muted" : "text-border-strong"}`}>
                {t.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center">
          <Inbox className="mx-auto h-7 w-7 text-muted" />
          <p className="mt-3 text-sm text-body">
            {found
              ? "ამ ნომრით ან ტელეფონით შეკვეთა ვერ მოიძებნა."
              : tab === "conflict"
                ? "შეუსაბამობა არ არის."
                : tab === "dispatch"
                  ? "გასაგზავნი შეკვეთა არ არის."
                  : "შეკვეთა არ არის."}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((row) => (
            <li key={row.id}>
              <Link
                href={`/admin/orders/${row.id}`}
                className="block rounded-lg border border-border bg-surface p-4 transition-colors hover:border-accent"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-ink">
                        {row.orderNumber}
                      </span>
                      {needsDispatch(row.paymentStatus, row.orderStatus) && (
                        <span className="flex items-center gap-1 rounded bg-success-soft px-1.5 py-0.5 text-xs font-medium text-success">
                          <PackageCheck className="h-3 w-3" />
                          გასაგზავნი
                        </span>
                      )}
                      {hasPaymentConflict(
                        row.paymentStatus,
                        row.orderStatus,
                        row.ackedPaymentStatus,
                      ) && (
                        <span className="flex items-center gap-1 rounded bg-danger-soft px-1.5 py-0.5 text-xs font-medium text-danger">
                          <AlertTriangle className="h-3 w-3" />
                          შეუსაბამობა
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-body">
                      {row.customerName}
                      {row.phone && (
                        <span className="text-muted"> · {formatGeorgianPhone(row.phone)}</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">{formatMoment(row.createdAt)}</p>
                  </div>

                  <div className="text-right">
                    <p className="text-base font-semibold text-ink">{formatGel(row.total)}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {PAYMENT_METHOD_LABEL[row.paymentMethod]}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-medium ${orderTone(row.orderStatus)}`}
                  >
                    {ORDER_STATUS_LABEL[row.orderStatus]}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-medium ${paymentTone(row.paymentStatus)}`}
                  >
                    {paymentStatusLabel(row.paymentStatus, row.paymentMethod, row.providerStatus)}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
