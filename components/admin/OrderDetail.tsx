"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  Trash2,
  Truck,
} from "lucide-react";
import { Badge, ConfirmDialog } from "@/components/admin/AdminUi";
import { REGION_NAMES } from "@/content/regions";
import {
  CREDO_CABINET_URL,
  formatMoment,
  orderTone,
  ORDER_STATUS_ACTION,
  ORDER_STATUS_LABEL,
  paymentStatusLabel,
  paymentTone,
  PAYMENT_METHOD_LABEL,
} from "@/lib/admin-labels";
import {
  allowedNextStatuses,
  bankHasNoRecord,
  hasPaymentConflict,
  isFinalStatus,
  needsDispatch,
  orderDeleteBlock,
} from "@/lib/order-status";
import CredoLogo from "@/components/payments/CredoLogo";
import { useAuth } from "@/lib/auth-context";
import { db } from "@/lib/firebase";
import { t } from "@/lib/i18n";
import { amountsDiffer } from "@/lib/money";
import { formatGeorgianPhone, toTelHref } from "@/lib/phone";
import { MAX_ADMIN_NOTE, MAX_DELIVERY_FEE, TERMINAL_PAYMENT_STATUSES } from "@/types";
import type { Order, OrderEditField, OrderStatus } from "@/types";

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

/** ⚠ `Record` და არა `switch`: ახალი რედაქტირებადი ველი თარგმანს მოითხოვს. */
const EDIT_FIELD_LABEL: Record<OrderEditField, string> = {
  deliveryFee: "მიწოდება",
  adminNote: "შენიშვნა",
};

function formatGel(value: number): string {
  return `${value.toLocaleString("ka-GE", { maximumFractionDigits: 2 })} ₾`;
}

function millis(value: unknown): number {
  if (typeof value === "number") return value;
  return (value as { toMillis?: () => number })?.toMillis?.() ?? 0;
}

export default function OrderDetail({ orderId }: { orderId: string }) {
  const { getIdToken } = useAuth();
  const router = useRouter();

  /*
    ⚠ `deleted` ცალკეა: წაშლის შემდეგ `onSnapshot` მაშინვე „არ არსებობს"-ს
    მოიტანს და გადამისამართებამდე ეკრანზე „შეკვეთა ვერ მოიძებნა"
    გამოჩნდებოდა — თითქოს რაღაც გაფუჭდა.
  */
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleted, setDeleted] = useState(false);

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [message, setMessage] = useState("");

  /*
    ⚠ ცალკე მდგომარეობა და ცალკე შეტყობინება: მდგომარეობის ღილაკები სხვა
    ბარათშია და გადახდის პასუხი იქ არ უნდა გამოჩნდეს. `null` ნიშნავს, რომ
    ცვლილება არ მიმდინარეობს — მნიშვნელობა კი იმ სამიზნეს ინახავს,
    რომელზეც დააჭირეს, რომ სპინერი სწორ ღილაკზე დატრიალდეს.
  */
  const [saving, setSaving] = useState<OrderStatus | null>(null);
  const [statusMessage, setStatusMessage] = useState("");

  const [acking, setAcking] = useState(false);
  const [conflictMessage, setConflictMessage] = useState("");

  /*
    ⚠ ორივე რედაქტირებადი ველი „დრაფტის" ლოგიკით მუშაობს: `null` ნიშნავს,
    რომ ადამიანი არ წერს და ეკრანზე ბაზის მნიშვნელობა ჩანს. ეს არ არის
    სტილი — ეს აუცილებლობაა: `onSnapshot` ცოცხალი მსმენელია და ყოველი
    განახლება `useEffect`-ით სინქრონიზებულ ველს კრეფის შუაში გადააწერდა.
  */
  const [feeDraft, setFeeDraft] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const [savingField, setSavingField] = useState<OrderEditField | null>(null);

  /*
    ⚠ შეტყობინება იმ ბარათში უნდა გამოჩნდეს, სადაც ღილაკს დააჭირეს —
    ორივე ველი სხვადასხვა ადგილასაა და ქვემოთ გამოტანილი პასუხი
    მიწოდების შენახვაზე უბრალოდ შეუმჩნეველი დარჩებოდა.
  */
  const [editMessage, setEditMessage] = useState<{ field: OrderEditField; text: string } | null>(
    null,
  );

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

  /**
   * მდგომარეობის შეცვლა.
   *
   * ⚠ `confirm` მხოლოდ გაუქმებაზე: ის ერთადერთი შეუქცევადი ნაბიჯია
   * (`lib/order-status.ts` — გაუქმებული საბოლოოა) და მარაგსაც აბრუნებს.
   *
   * ⚠ გაფრთხილება ცალკე წერს, რომ **ბანკის განაცხადი არ უქმდება**.
   * კრედოსთან გაუქმება ჩვენი ბაზიდან შეუძლებელია და თუ მენეჯერი ამას არ
   * იცის, კლიენტს კრედიტი დარჩება ნივთის გარეშე.
   */
  async function changeStatus(to: OrderStatus) {
    if (to === "cancelled") {
      const bankInvolved = order?.payment?.method !== "cash_on_delivery";
      const warning = bankInvolved
        ? "შეკვეთა გაუქმდება და მარაგი დაბრუნდება." +
          "\n\n⚠ ბანკის განაცხადი ამით არ უქმდება — კრედოს ცალკე უნდა შეატყობინო." +
          "\n\nგავაგრძელო?"
        : "შეკვეთა გაუქმდება და მარაგი დაბრუნდება. გავაგრძელო?";

      if (!window.confirm(warning)) return;
    }

    setSaving(to);
    setStatusMessage("");

    try {
      const token = await getIdToken();
      if (!token) {
        setStatusMessage("სესია ამოიწურა — შედი ხელახლა.");
        return;
      }

      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: to }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setStatusMessage(data?.error ?? "ვერ შესრულდა.");
        return;
      }

      // ცვლილებას მსმენელი თავად წამოიღებს — აქ მხოლოდ შედეგს ვამბობთ
      if (data?.kind === "changed") {
        setStatusMessage(
          `${ORDER_STATUS_LABEL[data.from as OrderStatus]} → ${ORDER_STATUS_LABEL[data.to as OrderStatus]}${
            data.stockReleased ? " · მარაგი დაბრუნდა" : ""
          }`,
        );
      } else if (data?.kind === "unchanged") {
        setStatusMessage("მდგომარეობა უკვე ასეთია.");
      } else if (data?.kind === "rejected") {
        setStatusMessage(`უარყოფილია: ${data.reason}`);
      }
    } catch {
      setStatusMessage("ვერ შესრულდა.");
    } finally {
      setSaving(null);
    }
  }

  /**
   * მიწოდების ფასის და შენიშვნის შენახვა.
   *
   * ⚠ `confirm` განზრახ **არ არის**: არც ერთი მათგანი შეუქცევადი არაა და
   * ორივე თავიდან შეიძლება შეიცვალოს. ყოველი დაწკაპუნებაზე კითხვა
   * მხოლოდ იმას მიაჩვევდა ადამიანს, რომ კითხვებს დაუკითხავად ეთანხმებოდეს
   * — და მაშინ გაუქმების კითხვაც აზრს დაკარგავდა.
   */
  async function saveEdit(patch: { deliveryFee?: number; adminNote?: string }) {
    const field: OrderEditField = patch.deliveryFee !== undefined ? "deliveryFee" : "adminNote";
    const say = (text: string) => setEditMessage({ field, text });

    setSavingField(field);
    setEditMessage(null);

    try {
      const token = await getIdToken();
      if (!token) {
        say("სესია ამოიწურა — შედი ხელახლა.");
        return;
      }

      const res = await fetch(`/api/admin/orders/${orderId}/edit`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        say(data?.error ?? "ვერ შესრულდა.");
        return;
      }

      if (data?.kind === "rejected") {
        say(`უარყოფილია: ${data.reason}`);
        return;
      }

      // შენახვის შემდეგ დრაფტი იხურება და ეკრანი ბაზას უბრუნდება
      if (field === "deliveryFee") setFeeDraft(null);
      else setNoteDraft(null);

      say(data?.kind === "unchanged" ? "ცვლილება არ იყო." : "შენახულია.");
    } catch {
      say("ვერ შესრულდა.");
    } finally {
      setSavingField(null);
    }
  }

  function saveFee() {
    // ⚠ ქართულ კლავიატურაზე მძიმეც ჩვეულებრივია — წერტილად გადაგვყავს
    const value = Number((feeDraft ?? "").replace(",", ".").trim());

    if (!Number.isFinite(value) || value < 0) {
      setEditMessage({ field: "deliveryFee", text: "ფასი არასწორია." });
      return;
    }

    void saveEdit({ deliveryFee: value });
  }

  /**
   * შეუსაბამობის ბანერის დახურვა.
   *
   * ⚠ `confirm` აქაც სავალდებულოა, თუმცა ეს ღილაკი არაფერს არ ცვლის
   * ბაზაში ფულის მხრივ: ის **ერთადერთ** სიგნალს ხურავს იმისა, რომ
   * ჩარიცხული თანხა უპატრონოდ დარჩა. შემთხვევითი დაწკაპუნებით
   * დაკარგული გაფრთხილება აღარსად გამოჩნდება.
   */
  async function ackConflict() {
    const ok = window.confirm(
      "ბანერი დაიხურება. დაადასტურე მხოლოდ მაშინ, თუ საკითხი ნამდვილად მოგვარებულია — " +
        "ბანკში გაუქმდა, თანხა დაბრუნდა, ან ნივთი ახალი შეკვეთით გაიგზავნა. გავაგრძელო?",
    );
    if (!ok) return;

    setAcking(true);
    setConflictMessage("");

    try {
      const token = await getIdToken();
      if (!token) {
        setConflictMessage("სესია ამოიწურა — შედი ხელახლა.");
        return;
      }

      const res = await fetch(`/api/admin/orders/${orderId}/ack-conflict`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setConflictMessage(data?.error ?? "ვერ შესრულდა.");
        return;
      }

      if (data?.kind === "rejected") setConflictMessage(`უარყოფილია: ${data.reason}`);
    } catch {
      setConflictMessage("ვერ შესრულდა.");
    } finally {
      setAcking(false);
    }
  }

  async function deleteForever() {
    setDeleting(true);
    setDeleteError("");

    try {
      const token = await getIdToken();
      if (!token) {
        setDeleteError("სესია ამოიწურა — შედი ხელახლა.");
        return;
      }

      const res = await fetch(`/api/admin/orders/${orderId}/delete`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setDeleteError(data?.error ?? "წაშლა ვერ შესრულდა.");
        return;
      }

      setDeleted(true);
      setDeleteOpen(false);
      router.replace("/admin/orders");
    } catch {
      setDeleteError("წაშლა ვერ შესრულდა.");
    } finally {
      setDeleting(false);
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
          {deleted ? "შეკვეთა წაიშალა. გადაგიყვანთ სიაზე…" : "შეკვეთა ვერ მოიძებნა."}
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
    ⚠ ღილაკები იმავე წესებიდან იხატება, რითაც სერვერი წყვეტს
    (`lib/order-status.ts`) — ანუ ეკრანი ისეთ ნაბიჯს ვერ შემოგვთავაზებს,
    რომელსაც სერვერი უარყოფდა. ცარიელი სია = საბოლოო მდგომარეობა.
  */
  const nextStatuses = allowedNextStatuses(order.orderStatus, payment.method, payment.status);
  const noBankRecord = bankHasNoRecord(payment.method, payment.status, payment.providerStatus);

  const conflict = hasPaymentConflict(
    payment.status,
    order.orderStatus,
    order.conflictAck?.paymentStatus,
  );
  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  const edits = Array.isArray(order.edits) ? order.edits : [];
  const orderIsFinal = isFinalStatus(order.orderStatus);
  const deleteBlock = orderDeleteBlock({
    orderStatus: order.orderStatus,
    method: payment.method,
    paymentStatus: payment.status,
    stockState: stock.state,
  });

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

      <header className="mb-5 rounded-md border border-border bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-latin text-2xl font-semibold text-ink">{order.orderNumber}</h1>
            <p className="mt-1 text-sm text-muted">
              {formatMoment(millis(order.createdAt))} · {PAYMENT_METHOD_LABEL[payment.method]}
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold text-ink">{formatGel(order.total)}</p>
            {order.deliveryFeePending && (
              <p className="text-xs text-muted">მიწოდება დასაზუსტებელია</p>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
          <Badge tone={orderTone(order.orderStatus)}>{ORDER_STATUS_LABEL[order.orderStatus]}</Badge>
          <Badge tone={paymentTone(payment.status)}>
            {paymentStatusLabel(payment.status, payment.method, payment.providerStatus)}
          </Badge>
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
      {/* ── შეუსაბამობა: ფული შემოვიდა, შეკვეთა დახურულია ── */}
      {/*
        ⚠ ეს ბანერი დისპეტჩერის ბანერზე მაღლა დგას და წითელია: აქ ფული
        უკვე მოძრაობს, მოქმედება კი არავის დაუგეგმავს. სხვა ყველა
        გაფრთხილება ამასთან შედარებით მოცდის.

        ⚠ იხატება მხოლოდ მაშინ, როცა ბანკის სტატუსი „ფულიანია"
        (`committed`/`settled`) და შეკვეთა დახურულია — იხ.
        `hasPaymentConflict`. ბანკის მხრიდან გაუქმება ან თანხის დაბრუნება
        მას თავისით აქრობს, ანუ ხელით დახურვა მხოლოდ `settled`-ისთვისაა
        საჭირო, სადაც პოლინგი უკვე შეჩერებულია.
      */}
      {conflict && (
        <div className="mb-5 rounded-lg border border-danger bg-danger-soft p-4">
          <div className="flex gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                ბანკმა თანხა დაადასტურა, შეკვეთა კი დახურულია
              </p>
              <p className="mt-1 text-sm text-body">
                გადახდა — {paymentStatusLabel(payment.status, payment.method, payment.providerStatus)};
                შეკვეთა —{" "}
                {ORDER_STATUS_LABEL[order.orderStatus]}. ეს ნიშნავს, რომ კლიენტმა ხელშეკრულებას
                გაუქმების შემდეგ მოაწერა ხელი: თანხა ჩაირიცხება, ნივთს კი არავინ გააგზავნის.
              </p>
              <p className="mt-1 text-sm text-muted">
                მარაგი გაუქმებისას დაბრუნდა — ნივთი შესაძლოა უკვე სხვას მიჰყიდეს. ან განაცხადი
                ბანკში უნდა გაუქმდეს, ან ნივთი ახალი შეკვეთით გაიგზავნოს.
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-3">
                <a
                  href={CREDO_CABINET_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
                >
                  კაბინეტის გახსნა
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                <button
                  onClick={ackConflict}
                  disabled={acking}
                  className="inline-flex items-center gap-2 rounded-md border border-border-strong bg-surface px-3 py-1.5 text-sm font-medium text-body transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
                >
                  {acking ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  მოგვარებულია
                </button>
              </div>

              {conflictMessage && <p className="mt-2 text-sm text-body">{conflictMessage}</p>}
            </div>
          </div>
        </div>
      )}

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

      {/* ── მდგომარეობა ── */}
      {/*
        ⚠ ეს ბარათი ყველაზე მაღლა დგას განზრახ: 2026-09-18-მდე ხელით
        შეცვლის გზა საერთოდ არ არსებობდა და შეკვეთა „გასაგზავნი" ჩანართში
        სამუდამოდ რჩებოდა. ყოველდღიური მოქმედება სწორედ ესაა.
      */}
      <Card title="მდგომარეობა">
        {nextStatuses.length === 0 ? (
          <p className="text-sm text-muted">
            „{ORDER_STATUS_LABEL[order.orderStatus]}“ საბოლოოა — ცვლილება აღარ ხდება.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {nextStatuses.map((to) => {
              const danger = to === "cancelled";
              const Icon = danger ? Ban : to === "shipped" ? Truck : Check;

              return (
                <button
                  key={to}
                  onClick={() => changeStatus(to)}
                  disabled={saving !== null}
                  className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:opacity-60 ${
                    danger
                      ? "border border-danger text-danger hover:bg-danger-soft"
                      : "bg-accent text-accent-ink hover:bg-accent-hover"
                  }`}
                >
                  {saving === to ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                  {ORDER_STATUS_ACTION[to]}
                </button>
              );
            })}
          </div>
        )}

        {/*
          ⚠ განვადებაზე „გაგზავნილად მონიშვნა" მანამ არ გამოჩნდება, სანამ
          ბანკი თანხას არ დაადასტურებს. ეს დუმილი მენეჯერისთვის
          გაუგებარი იქნებოდა — ამიტომ მიზეზი ცხადად წერია.
        */}
        {order.orderStatus === "confirmed" &&
          payment.method !== "cash_on_delivery" &&
          !nextStatuses.includes("shipped") && (
            <p className="mt-2 text-xs text-muted">
              გაგზავნა ხელმისაწვდომი გახდება მას შემდეგ, რაც ბანკი გადახდას დაადასტურებს.
            </p>
          )}

        {/*
          ⚠ ვინ და როდის — ეს ჟურნალი ფინანსური პასუხისმგებლობისაა და არა
          მოხერხებულობის. uid სრულად `title`-შია: ეკრანზე ის ზედმეტ ადგილს
          იკავებს, დავის დროს კი მთლიანი სჭირდება.
        */}
        {history.length > 0 && (
          <ul className="mt-3 space-y-1 border-t border-border pt-3 text-xs text-muted">
            {[...history].reverse().map((e, i) => (
              <li key={`${e.at}-${i}`} className="flex flex-wrap justify-between gap-2">
                <span>
                  {ORDER_STATUS_LABEL[e.from]} → {ORDER_STATUS_LABEL[e.to]}
                </span>
                <span title={e.by}>
                  {formatMoment(e.at)} · <span className="font-mono">{e.by.slice(0, 8)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}

        {statusMessage && <p className="mt-2 text-sm text-body">{statusMessage}</p>}
      </Card>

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
            value={
              feeDraft === null ? (
                <span className="inline-flex items-center gap-2">
                  {order.deliveryFeePending ? "დასაზუსტებელი" : formatGel(order.deliveryFee)}
                  {/*
                    ⚠ დახურულ შეკვეთაზე ღილაკი არ ჩანს — სერვერიც უარს
                    იტყვის (`lib/edit-order.ts`), აქ უბრალოდ იმას არ
                    ვთავაზობთ, რაც არ შეიძლება.
                  */}
                  {!orderIsFinal && (
                    <button
                      onClick={() => setFeeDraft(order.deliveryFeePending ? "" : String(order.deliveryFee))}
                      className="text-xs text-accent hover:underline"
                    >
                      შეცვლა
                    </button>
                  )}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={MAX_DELIVERY_FEE}
                    step="0.01"
                    value={feeDraft}
                    autoFocus
                    onChange={(e) => setFeeDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveFee();
                      if (e.key === "Escape") setFeeDraft(null);
                    }}
                    className="w-24 rounded border border-border bg-surface px-2 py-1 text-right text-sm text-ink outline-none focus:border-accent"
                  />
                  <button
                    onClick={saveFee}
                    disabled={savingField !== null}
                    className="rounded bg-accent px-2 py-1 text-xs font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-60"
                  >
                    შენახვა
                  </button>
                  <button
                    onClick={() => setFeeDraft(null)}
                    className="text-xs text-muted hover:text-ink"
                  >
                    გაუქმება
                  </button>
                </span>
              )
            }
          />
          <div className="flex justify-between pt-1 text-base font-semibold text-ink">
            <span>ჯამი</span>
            <span>{formatGel(order.total)}</span>
          </div>
        </div>

        {editMessage?.field === "deliveryFee" && (
          <p className="mt-2 text-sm text-body">{editMessage.text}</p>
        )}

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
          ⚠ ეს ხაზი იმიტომ არსებობს, რომ „ბანკს განაცხადი არ მიუღია"
          მენეჯერისთვის თავისთავად გასაგები არ არის. ის უნდა ხვდებოდეს,
          რომ ლოდინს აზრი არ აქვს: ბანკის მხარეს განსახილველი არაფერია
          და დრო თავისით ვერაფერს შეცვლის.
        */}
        {noBankRecord && (
          <p className="mt-3 rounded border border-border bg-surface-alt p-2 text-xs text-body">
            ბანკის სტატუსის API ამ კოდზე ჩანაწერს ვერ პოულობს — კლიენტმა გადამისამართების
            ბმული ან არ გახსნა, ან თანხმობის ეკრანს არ გაცდა. ლოდინი უშედეგოა: დაურეკე
            მყიდველს.
          </p>
        )}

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
            {order.conflictAck && (
              <Line
                label="შეუსაბამობა დახურულია"
                value={
                  <span title={order.conflictAck.by}>
                    {formatMoment(order.conflictAck.at)} ·{" "}
                    <span className="font-mono">{order.conflictAck.by.slice(0, 8)}</span>
                  </span>
                }
              />
            )}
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
          {/*
            ⚠ კურიერთან გადახდას შესამოწმებელი ბანკი არ ჰყავს — სერვერი
            „გამოტოვებულია"-ს დააბრუნებდა. ღილაკი, რომელიც არაფერს აკეთებს,
            მხოლოდ აბნევს (2026-10-01).
          */}
          {payment.method !== "cash_on_delivery" && (
            <button
              onClick={checkStatus}
              disabled={checking}
              className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
              სტატუსის შემოწმება
            </button>
          )}

          {/*
            ⚠ მხოლოდ განვადებაზე: კურიერთან გადახდას ბანკის ბმული არ აქვს.
            დასრულებულ გადახდაზეც არ ჩანს — სერვერი მას ისედაც უარყოფს
            (`startPayment` → `isTerminal`).
          */}
          {payment.method === "installment" && !TERMINAL_PAYMENT_STATUSES.includes(payment.status) && (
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

      {/* ── მენეჯერის შენიშვნა ── */}
      {/*
        ⚠ დახურულ შეკვეთაზეც იწერება და განზრახ: სწორედ მაშინაა ყველაზე
        საჭირო („გაუქმდა, რადგან კლიენტმა გადაიფიქრა"). ეს ერთადერთი ველია
        პანელში, რომელსაც მდგომარეობა არ ზღუდავს.
      */}
      <Card title="მენეჯერის შენიშვნა">
        <textarea
          value={noteDraft ?? order.adminNote ?? ""}
          onChange={(e) => setNoteDraft(e.target.value)}
          rows={3}
          maxLength={MAX_ADMIN_NOTE}
          placeholder="დავურეკე, ხვალ 14:00-ზე მოვა · მიწოდება შევათანხმეთ 20 ₾-ზე"
          className="w-full resize-y rounded border border-border bg-surface p-2 text-sm text-ink outline-none transition-colors focus:border-accent"
        />

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            onClick={() => void saveEdit({ adminNote: noteDraft ?? "" })}
            disabled={savingField !== null || noteDraft === null}
            className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {savingField === "adminNote" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            შენახვა
          </button>

          {noteDraft !== null && (
            <button onClick={() => setNoteDraft(null)} className="text-sm text-muted hover:text-ink">
              გაუქმება
            </button>
          )}

          {editMessage?.field === "adminNote" && (
            <span className="text-sm text-body">{editMessage.text}</span>
          )}
        </div>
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
                  <span className="text-ink">
                    {paymentStatusLabel(event.status, payment.method, event.providerStatus)}
                  </span>
                  {/*
                    ⚠ ერთფეროვანი პასუხები ერთ ხაზად იკუმშება (`appendEvent`):
                    `at` პირველი პასუხია, `lastAt` — ბოლო. ასე 32 იდენტური
                    შემოწმება ჟურნალს აღარ ავსებს და პირველ მტკიცებულებას
                    ზღვრიდან აღარ ყრის.
                  */}
                  <span className="text-xs text-muted">
                    {formatMoment(event.at)}
                    {(event.repeats ?? 1) > 1 &&
                      ` → ${formatMoment(event.lastAt ?? event.at)} · ${event.repeats} შემოწმება`}
                  </span>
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

      {/* ── რედაქტირების ჟურნალი ── */}
      {edits.length > 0 && (
        <CollapsibleCard title={`ხელით ცვლილებები (${edits.length})`}>
          <ul className="space-y-1.5 text-sm">
            {[...edits].reverse().map((e, i) => (
              <li key={`${e.at}-${i}`} className="flex flex-wrap justify-between gap-2">
                <span className="text-body">
                  {EDIT_FIELD_LABEL[e.field]}: <span className="text-muted">{e.from}</span> →{" "}
                  {e.to}
                </span>
                <span className="text-xs text-muted" title={e.by}>
                  {formatMoment(e.at)} · <span className="font-mono">{e.by.slice(0, 8)}</span>
                </span>
              </li>
            ))}
          </ul>
        </CollapsibleCard>
      )}

      {/* ── წაშლა ── */}
      {/*
        ⚠ ყოველთვის ჩანს და არა მხოლოდ მაშინ, როცა დაშვებულია: დამალული
        ღილაკი კითხვას ბადებს („წაშლა საერთოდ არ შეიძლება?"), გამორთული კი
        მიზეზს ამბობს. წესი იგივეა, რაც სერვერზე — `orderDeleteBlock`.
      */}
      <section className="mt-6 rounded-md border border-danger/25 bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 max-w-lg">
            <h2 className="text-sm font-semibold text-ink">შეკვეთის წაშლა</h2>
            <p className="mt-0.5 text-sm text-muted">
              {deleteBlock ??
                "სამუდამოდ წაიშლება — სიიდანაც და Excel-ის ექსპორტიდანაც. ნომერი ხელახლა არ გაიცემა."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteError("");
              setDeleteOpen(true);
            }}
            disabled={deleteBlock !== null}
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-danger px-4 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger-soft disabled:cursor-not-allowed disabled:border-border disabled:text-muted disabled:hover:bg-transparent"
          >
            <Trash2 className="h-4 w-4" />
            წაშლა
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={deleteOpen}
        title={`${order.orderNumber} — სამუდამოდ წაშლა`}
        confirmLabel="სამუდამოდ წაშლა"
        requireText={order.orderNumber}
        busy={deleting}
        error={deleteError}
        onConfirm={() => void deleteForever()}
        onClose={() => setDeleteOpen(false)}
      >
        შეკვეთა მყიდველის მონაცემებით წაიშლება და მისი აღდგენა შეუძლებელი იქნება. ჟურნალში
        დარჩება მხოლოდ ნომერი, თანხა და ვინ წაშალა.
      </ConfirmDialog>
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
