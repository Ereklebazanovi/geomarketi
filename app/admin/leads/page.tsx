"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import { Check, ExternalLink, Inbox, Loader2, Phone, RotateCcw, Trash2 } from "lucide-react";
import { Badge, ConfirmDialog, EmptyState, FilterTabs, PageHeader } from "@/components/admin/AdminUi";
import { db } from "@/lib/firebase";
import { formatMoment } from "@/lib/admin-labels";
import { formatGeorgianPhone, toTelHref } from "@/lib/phone";
import { OPERATOR_INSTALLMENT_BANKS } from "@/content/installment-banks";
import type { LeadStatus } from "@/types";

/** კომპანიის ქართული სახელი; უცნობ id-ზე თავად id, რომ ჩანაწერი არ დაიმალოს. */
function bankLabel(bankId: string): string {
  return OPERATOR_INSTALLMENT_BANKS.find((b) => b.id === bankId)?.name.ka ?? bankId;
}

type Row = {
  id: string;
  name: string;
  phone: string;
  productId: string;
  productTitle: string;
  status: LeadStatus;
  createdAt: number;
  termsVersion: string;
  /** `null` = ჩვეულებრივი „მოითხოვე შეთავაზება“ */
  installment: { bankId: string; personalId: string; price: number | null } | null;
};

export default function AdminLeadsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | LeadStatus>("new");
  const [busyId, setBusyId] = useState<string | null>(null);

  /* წასაშლელი მოთხოვნა — `null`, როცა ფანჯარა დახურულია */
  const [toDelete, setToDelete] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    /*
      real-time: ახალი მოთხოვნა გვერდის განახლების გარეშე უნდა გამოჩნდეს.

      ⚠ `limit` აუცილებელია: ლიმიტის გარეშე მსმენელი მთელ კოლექციას იკითხავს
      და ბაზის კვოტას ჭამს. ძველი მოთხოვნები ისედაც დამუშავებულია.
    */
    const q = query(collection(db, "leads"), orderBy("createdAt", "desc"), limit(200));
    return onSnapshot(
      q,
      (snap) => {
        setRows(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: typeof data.name === "string" ? data.name : "",
              phone: typeof data.phone === "string" ? data.phone : "",
              productId: typeof data.productId === "string" ? data.productId : "",
              productTitle: typeof data.productTitle === "string" ? data.productTitle : "",
              status: data.status === "done" ? "done" : "new",
              createdAt: data.createdAt?.toMillis?.() ?? 0,
              termsVersion: typeof data.termsVersion === "string" ? data.termsVersion : "",
              installment:
                data.kind === "installment"
                  ? {
                      bankId: typeof data.bankId === "string" ? data.bankId : "",
                      personalId: typeof data.personalId === "string" ? data.personalId : "",
                      price: typeof data.price === "number" ? data.price : null,
                    }
                  : null,
            };
          }),
        );
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, []);

  const visible = useMemo(
    () => (filter === "all" ? rows : rows.filter((r) => r.status === filter)),
    [rows, filter],
  );

  const newCount = rows.filter((r) => r.status === "new").length;

  async function setStatus(row: Row, status: LeadStatus) {
    setBusyId(row.id);
    try {
      await updateDoc(doc(db, "leads", row.id), { status });
    } finally {
      setBusyId(null);
    }
  }

  /*
    ⚠ მოთხოვნა, შეკვეთისგან განსხვავებით, ფულის ჩანაწერი არ არის — მხოლოდ
    სახელი და ნომერია. ამიტომ წაშლა ნებისმიერ მდგომარეობაზე დაშვებულია და
    პირდაპირ ბრაუზერიდან ხდება (`firestore.rules`: ადმინს `delete` აქვს).
  */
  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteDoc(doc(db, "leads", toDelete.id));
      setToDelete(null);
    } catch {
      setDeleteError("წაშლა ვერ შესრულდა. სცადე თავიდან.");
    } finally {
      setDeleting(false);
    }
  }

  const tabs = [
    { key: "new" as const, label: "ახალი", count: newCount },
    { key: "done" as const, label: "დამუშავებული", count: rows.length - newCount },
    { key: "all" as const, label: "ყველა", count: rows.length },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="მოთხოვნები"
        description={
          <>
            „მოითხოვე შეთავაზება“ — პროდუქტები, რომლებიც ონლაინ არ იყიდება (მონტაჟი, ზომა,
            ინდივიდუალური შერჩევა). მყიდველი ტოვებს ნომერს, თქვენ ურეკავთ. აქვე მოდის
            განვადების განაცხადები (ლიბერთი, სვის კაპიტალი) პირადი ნომრით, ინვოისის
            შესავსებად.
          </>
        }
      />

      <div className="mb-4">
        <FilterTabs tabs={tabs} value={filter} onChange={setFilter} />
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={filter === "new" ? "ახალი მოთხოვნა არ არის" : "ჩანაწერი არ არის"}
          hint={filter === "new" ? "ყველა მოთხოვნა დამუშავებულია." : undefined}
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-surface shadow-card">
          {visible.map((row) => {
            const done = row.status === "done";
            const busy = busyId === row.id;

            return (
              <li
                key={row.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5"
              >
                {/* ვინ და რა */}
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                      done ? "bg-surface-alt text-muted" : "bg-accent-soft text-accent-hover"
                    }`}
                  >
                    {row.name.trim().charAt(0) || "?"}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={`text-sm font-semibold ${done ? "text-muted" : "text-ink"}`}>
                        {row.name}
                      </span>
                      <Badge tone={done ? "muted" : "accent"}>{done ? "დამუშავებული" : "ახალი"}</Badge>
                      {row.installment && (
                        <Badge tone="navy">განვადება · {bankLabel(row.installment.bankId)}</Badge>
                      )}
                    </div>
                    {row.productTitle ? (
                      <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-body">
                        <span className="truncate">{row.productTitle}</span>
                        {row.productId && (
                          <Link
                            href={`/ka/products/${row.productId}`}
                            target="_blank"
                            className="shrink-0 text-muted hover:text-accent"
                            aria-label="პროდუქტის ნახვა საიტზე"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-muted">პროდუქტი მითითებული არ არის</p>
                    )}
                    {/*
                      ინვოისისთვის საჭირო ორი ციფრი ერთ ხაზზე: ოპერატორი მათ
                      ბანკის ფორმაში აკოპირებს. `select-all` ერთი დაწკაპუნებით
                      მონიშნავს მთლიან ნომერს.
                    */}
                    {row.installment && (
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-body">
                        <span>
                          პირადი ნომერი:{" "}
                          <span className="font-latin select-all font-semibold text-ink">
                            {row.installment.personalId || "—"}
                          </span>
                        </span>
                        {row.installment.price !== null && (
                          <span>
                            ფასი:{" "}
                            <span className="font-latin font-semibold text-ink">
                              {row.installment.price} ₾
                            </span>
                          </span>
                        )}
                      </p>
                    )}
                    {/* რომელ რედაქციაზე დათანხმდა: დავის შემთხვევაში ეს არის მტკიცებულება */}
                    <p className="mt-1 text-xs text-muted">
                      {formatMoment(row.createdAt)}
                      {row.termsVersion && ` · წესები ${row.termsVersion}`}
                    </p>
                  </div>
                </div>

                {/* მოქმედებები */}
                <div className="flex flex-wrap items-center gap-2 pl-13 sm:shrink-0 sm:pl-0">
                  <a
                    href={toTelHref(row.phone)}
                    className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                  >
                    <Phone className="h-4 w-4" />
                    <span className="font-latin">{formatGeorgianPhone(row.phone)}</span>
                  </a>

                  {done ? (
                    <button
                      type="button"
                      onClick={() => setStatus(row, "new")}
                      disabled={busy}
                      className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface-alt hover:text-ink disabled:opacity-60"
                    >
                      <RotateCcw className="h-4 w-4" />
                      დაბრუნება
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStatus(row, "done")}
                      disabled={busy}
                      className="inline-flex items-center gap-2 rounded-md bg-success px-3 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      დამუშავდა
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError("");
                      setToDelete(row);
                    }}
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" />
                    წაშლა
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="მოთხოვნის წაშლა"
        confirmLabel="წაშლა"
        busy={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onClose={() => setToDelete(null)}
      >
        {toDelete && (
          <>
            <span className="font-medium text-ink">{toDelete.name}</span> ·{" "}
            {formatGeorgianPhone(toDelete.phone)}
            {toDelete.productTitle && <> · {toDelete.productTitle}</>}
            <br />
            მოთხოვნა სამუდამოდ წაიშლება.
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}
