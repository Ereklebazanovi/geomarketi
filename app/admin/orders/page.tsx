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
import {
  AlertTriangle,
  ChevronRight,
  Inbox,
  Loader2,
  PackageCheck,
  Search,
  SearchX,
  X,
} from "lucide-react";
import { Badge, EmptyState, FilterTabs, PageHeader } from "@/components/admin/AdminUi";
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

/**
 * ⚠ ჩანართები მდგომარეობის **ჯგუფებია** და არა თითო მდგომარეობა (2026-10-01).
 *
 * ადრე რვა ჩანართი იყო (ყოველ მდგომარეობას თავისი + „გასაგზავნი" +
 * „ყველა"), მობილურზე ოთხ ხაზად იშლებოდა, ნაგულისხმევი კი „გასაგზავნი"
 * იყო — ანუ პანელის გახსნისას შეკვეთების უმეტესობა უბრალოდ არ ჩანდა.
 * ზუსტი მდგომარეობა ყოველ სტრიქონზე ნიშნულად წერია, ჩანართი კი მხოლოდ
 * კითხვას პასუხობს: „რომელ ეტაპზეა".
 *
 * ⚠ „გასაგზავნი" და „შეუსაბამობა" ჩანართები აღარაა: ისინი ფულს ეხება და
 * სიის თავში ზოლად ჩნდება, როცა მართლა არის — ჩანართში დამალული
 * გაფრთხილება შეუმჩნეველი რჩებოდა.
 */
type Group = "all" | "new" | "active" | "completed" | "closed";
type Focus = "dispatch" | "conflict" | null;

const GROUP_STATUSES: Record<Exclude<Group, "all">, readonly OrderStatus[]> = {
  new: ["new"],
  active: ["confirmed", "shipped"],
  completed: ["completed"],
  closed: ["cancelled", "abandoned"],
};

function inGroup(row: Row, group: Group): boolean {
  return group === "all" || GROUP_STATUSES[group].includes(row.orderStatus);
}

/** ადგილზე ძებნა: ნომერი, სახელი, ტელეფონის ციფრები */
function matches(row: Row, raw: string): boolean {
  const value = raw.trim().toLowerCase();
  if (!value) return true;
  const digits = value.replace(/\D/g, "");
  return (
    row.orderNumber.toLowerCase().includes(value) ||
    row.customerName.toLowerCase().includes(value) ||
    (digits.length >= 3 && row.phone.replace(/\D/g, "").includes(digits))
  );
}

export default function AdminOrdersPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [group, setGroup] = useState<Group>("all");
  const [focus, setFocus] = useState<Focus>(null);

  const [term, setTerm] = useState("");
  /** ბაზის ძებნის შედეგი; `null` — ბაზაში ჯერ არ გვიძებნია */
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

  /*
    ⚠ ყველა მრიცხველი **ჩატვირთულ 30-ს** ეხება და არა მთელ ბაზას. სრული
    დათვლა ყოველ გახსნაზე კოლექციის სკანირებას მოითხოვდა — სწორედ ასე
    ამოიწურა ერთხელ Firestore-ის დღიური ლიმიტი (`docs/status.md`).

    ⚠ `hasOlder` — ლიმიტი სავსეა, ანუ ბაზაში შეიძლება უფრო ძველი შეკვეთაც
    იყოს. მხოლოდ მაშინ ვამბობთ ამას ეკრანზე და მხოლოდ მაშინ ვეძებთ ბაზაში:
    ნაკლებ შეკვეთაზე ყველაფერი უკვე ჩატვირთულია და „ბოლო 30-დან 1"
    უაზრო ტექსტი იყო (2026-10-01).
  */
  const hasOlder = rows.length >= LIST_LIMIT;

  const dispatchRows = useMemo(
    () => rows.filter((r) => needsDispatch(r.paymentStatus, r.orderStatus)),
    [rows],
  );

  /*
    ⚠ ფული შემოვიდა, შეკვეთა კი დახურულია — იხ. `hasPaymentConflict`.
    ეს ერთადერთი მდგომარეობაა, სადაც ზარალი უკვე დგება და არა მხოლოდ
    ემუქრება, ამიტომ მისი ზოლი ყველაზე მაღლაა და წითელი.
  */
  const conflictRows = useMemo(
    () =>
      rows.filter((r) => hasPaymentConflict(r.paymentStatus, r.orderStatus, r.ackedPaymentStatus)),
    [rows],
  );

  const searchActive = term.trim().length > 0;

  const visible = useMemo(() => {
    if (searchActive) return found ?? rows.filter((r) => matches(r, term));
    if (focus === "dispatch") return dispatchRows;
    if (focus === "conflict") return conflictRows;
    return rows.filter((r) => inGroup(r, group));
  }, [rows, group, focus, term, found, searchActive, dispatchRows, conflictRows]);

  /*
    ⚠ ძებნა ორ საფეხურად. აკრეფისას ჩატვირთულ სიაში იფილტრება (უფასოა და
    ყოველ ასოზე მოთხოვნას არ იწვევს); Enter კი ბაზაში ეძებს — მხოლოდ
    მაშინ, როცა ადგილზე ვერაფერი მოიძებნა.
  */
  async function searchDatabase(raw: string) {
    const value = raw.trim();
    if (!value || rows.some((r) => matches(r, value))) return;

    /* ყველა შეკვეთა უკვე ჩატვირთულია — ბაზა ახალს ვერაფერს იპოვის */
    if (!hasOlder) {
      setFound([]);
      return;
    }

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

  const count = (g: Group) => rows.filter((r) => inGroup(r, g)).length;

  const tabs = [
    { key: "all" as const, label: "ყველა", count: rows.length },
    { key: "new" as const, label: "ახალი", count: count("new") },
    { key: "active" as const, label: "მიმდინარე", count: count("active") },
    { key: "completed" as const, label: "დასრულებული", count: count("completed") },
    { key: "closed" as const, label: "გაუქმებული", count: count("closed") },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="შეკვეთები"
        description="კალათით და განვადებით გაფორმებული ყიდვები — ფასით, მისამართით და გადახდით."
        actions={<OrdersExport />}
      />

      {/* ── ფული მოძრაობს: ზოლები ჩნდება მხოლოდ მაშინ, როცა მართლა არის ── */}
      {conflictRows.length > 0 && (
        <FocusBar
          tone="danger"
          active={focus === "conflict"}
          icon={AlertTriangle}
          text={`${conflictRows.length} შეკვეთაზე ბანკმა თანხა დაადასტურა, შეკვეთა კი გაუქმებულია`}
          onToggle={() => setFocus(focus === "conflict" ? null : "conflict")}
        />
      )}
      {dispatchRows.length > 0 && (
        <FocusBar
          tone="success"
          active={focus === "dispatch"}
          icon={PackageCheck}
          text={`${dispatchRows.length} შეკვეთა გადახდილია და გასაგზავნია`}
          onToggle={() => setFocus(focus === "dispatch" ? null : "dispatch")}
        />
      )}

      {/* ── ფილტრი და ძებნა ── */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          tabs={tabs}
          value={focus || searchActive ? null : group}
          onChange={(key) => {
            setGroup(key);
            setFocus(null);
            setTerm("");
            setFound(null);
          }}
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void searchDatabase(term);
          }}
          className="relative w-full lg:w-80"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              setFound(null);
            }}
            placeholder="ნომერი, სახელი ან ტელეფონი"
            className="w-full rounded-md border border-border bg-surface py-2 pl-9 pr-9 text-sm text-ink shadow-card outline-none transition-colors placeholder:text-muted focus:border-accent"
          />
          {searching ? (
            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted" />
          ) : (
            term && (
              <button
                type="button"
                aria-label="ძებნის გასუფთავება"
                onClick={() => {
                  setTerm("");
                  setFound(null);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            )
          )}
        </form>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      ) : visible.length === 0 ? (
        searchActive ? (
          <EmptyState
            icon={SearchX}
            title="ვერაფერი მოიძებნა"
            hint={
              !hasOlder
                ? "ამ ნომრით, სახელით ან ტელეფონით შეკვეთა არ არის."
                : found
                  ? "ბაზაშიც ასეთი შეკვეთა არ არის. ნომერი სრულად აკრიფე: GM26090042 ან 555123456."
                  : "სიაში არ ჩანს — დააჭირე Enter-ს და ძველ შეკვეთებშიც მოვძებნი."
            }
          />
        ) : (
          <EmptyState
            icon={Inbox}
            title={rows.length === 0 ? "შეკვეთა ჯერ არ არის" : "ამ ჯგუფში შეკვეთა არ არის"}
            hint={rows.length === 0 ? "საიტიდან გაფორმებული შეკვეთა აქ მაშინვე გამოჩნდება." : undefined}
          />
        )
      ) : (
        <>
          <div className="overflow-hidden rounded-md border border-border bg-surface shadow-card">
            {/* სვეტების სათაური მხოლოდ ფართო ეკრანზე — მობილურზე სტრიქონი ბარათია */}
            <div className="hidden grid-cols-[1.1fr_1.4fr_1.5fr_1fr_0.8fr_1.25rem] gap-4 border-b border-border bg-surface-alt/60 px-5 py-2.5 text-2xs font-medium uppercase tracking-wide text-muted md:grid">
              <span>შეკვეთა</span>
              <span>მყიდველი</span>
              <span>გადახდა</span>
              <span>სტატუსი</span>
              <span className="text-right">თანხა</span>
              <span />
            </div>
            <ul className="divide-y divide-border">
              {visible.map((row) => (
                <li key={row.id}>
                  <OrderRow row={row} />
                </li>
              ))}
            </ul>
          </div>
          {searchActive && found && hasOlder ? (
            <p className="mt-3 text-center text-xs text-muted">ნაპოვნია ძველ შეკვეთებში</p>
          ) : (
            !searchActive &&
            hasOlder && (
              <p className="mt-3 text-center text-xs text-muted">
                სიაში ბოლო {LIST_LIMIT} შეკვეთა ჩანს. უფრო ძველი იპოვე ძებნით — აკრიფე ნომერი ან
                ტელეფონი და დააჭირე Enter.
              </p>
            )
          )}
        </>
      )}
    </div>
  );
}

function OrderRow({ row }: { row: Row }) {
  const dispatch = needsDispatch(row.paymentStatus, row.orderStatus);
  const conflict = hasPaymentConflict(row.paymentStatus, row.orderStatus, row.ackedPaymentStatus);
  const closed = row.orderStatus === "cancelled" || row.orderStatus === "abandoned";

  return (
    <Link
      href={`/admin/orders/${row.id}`}
      className={`group block px-4 py-3.5 transition-colors hover:bg-surface-alt/60 md:grid md:grid-cols-[1.1fr_1.4fr_1.5fr_1fr_0.8fr_1.25rem] md:items-center md:gap-4 md:px-5 ${
        closed ? "text-muted" : ""
      }`}
    >
      {/* შეკვეთა + თარიღი (მობილურზე თანხაც აქვეა) */}
      <div className="flex items-start justify-between gap-3 md:block">
        <div className="min-w-0">
          <p className={`font-latin text-sm font-semibold ${closed ? "text-muted" : "text-ink"}`}>
            {row.orderNumber}
          </p>
          <p className="mt-0.5 text-xs text-muted">{formatMoment(row.createdAt)}</p>
        </div>
        <p className={`text-base font-semibold md:hidden ${closed ? "text-muted" : "text-ink"}`}>
          {formatGel(row.total)}
        </p>
      </div>

      {/* მყიდველი */}
      <div className="mt-2 min-w-0 md:mt-0">
        <p className={`truncate text-sm ${closed ? "text-muted" : "text-ink"}`}>{row.customerName}</p>
        {row.phone && <p className="text-xs text-muted">{formatGeorgianPhone(row.phone)}</p>}
      </div>

      {/* გადახდა */}
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 md:mt-0 md:block">
        <p className="text-xs text-muted md:mb-1">{PAYMENT_METHOD_LABEL[row.paymentMethod]}</p>
        <Badge tone={paymentTone(row.paymentStatus)}>
          {paymentStatusLabel(row.paymentStatus, row.paymentMethod, row.providerStatus)}
        </Badge>
      </div>

      {/* სტატუსი + ფულის ნიშნები */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5 md:mt-0">
        <Badge tone={orderTone(row.orderStatus)}>{ORDER_STATUS_LABEL[row.orderStatus]}</Badge>
        {dispatch && (
          <span className="inline-flex items-center gap-1 text-2xs font-medium text-success-strong">
            <PackageCheck className="h-3.5 w-3.5" />
            გასაგზავნი
          </span>
        )}
        {conflict && (
          <span className="inline-flex items-center gap-1 text-2xs font-medium text-danger">
            <AlertTriangle className="h-3.5 w-3.5" />
            შეუსაბამობა
          </span>
        )}
      </div>

      <p
        className={`hidden text-right text-sm font-semibold md:block ${closed ? "text-muted" : "text-ink"}`}
      >
        {formatGel(row.total)}
      </p>

      <ChevronRight className="hidden h-4 w-4 text-border-strong transition-colors group-hover:text-muted md:block" />
    </Link>
  );
}

/** ფულთან დაკავშირებული ზოლი — დაჭერით სია მხოლოდ ამ შეკვეთებს აჩვენებს. */
function FocusBar({
  tone,
  active,
  icon: Icon,
  text,
  onToggle,
}: {
  tone: "success" | "danger";
  active: boolean;
  icon: typeof PackageCheck;
  text: string;
  onToggle: () => void;
}) {
  const colors =
    tone === "danger"
      ? "border-danger/30 bg-danger-soft text-danger"
      : "border-success/30 bg-success-soft text-success-strong";

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`mb-3 flex w-full items-center gap-3 rounded-md border px-4 py-3 text-left text-sm font-medium transition-shadow hover:shadow-card ${colors}`}
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span className="min-w-0 flex-1">{text}</span>
      <span className="shrink-0 text-xs font-semibold underline-offset-2 hover:underline">
        {active ? "ყველას ჩვენება" : "ნახვა"}
      </span>
    </button>
  );
}
