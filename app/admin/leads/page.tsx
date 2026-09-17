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
import { db } from "@/lib/firebase";
import { formatGeorgianPhone, toTelHref } from "@/lib/phone";
import type { LeadStatus } from "@/types";

type Row = {
  id: string;
  name: string;
  phone: string;
  productId: string;
  productTitle: string;
  status: LeadStatus;
  createdAt: number;
  termsVersion: string;
};

function formatDate(ms: number): string {
  if (!ms) return "";
  return new Intl.DateTimeFormat("ka-GE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(ms));
}

export default function AdminLeadsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | LeadStatus>("new");
  const [busyId, setBusyId] = useState<string | null>(null);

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

  async function remove(row: Row) {
    if (!confirm(`წავშალოთ მოთხოვნა: ${row.name}, ${row.phone}?`)) return;
    setBusyId(row.id);
    try {
      await deleteDoc(doc(db, "leads", row.id));
    } finally {
      setBusyId(null);
    }
  }

  const tabs: Array<{ key: "all" | LeadStatus; label: string; count: number }> = [
    { key: "new", label: "ახალი", count: newCount },
    { key: "done", label: "დამუშავებული", count: rows.length - newCount },
    { key: "all", label: "ყველა", count: rows.length },
  ];

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-5">
        <h1 className="text-xl font-semibold text-ink">მოთხოვნები</h1>
        <p className="mt-1 text-sm text-muted">
          „მოითხოვე შეთავაზება“ ფორმიდან შემოსული განაცხადები
        </p>
      </header>

      <div className="mb-4 flex gap-1">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              filter === tab.key
                ? "bg-accent-soft text-accent"
                : "text-body hover:bg-surface-alt hover:text-ink"
            }`}
          >
            {tab.label}
            <span className="text-xs text-muted">{tab.count}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center">
          <Inbox className="mx-auto h-7 w-7 text-muted" />
          <p className="mt-3 text-sm text-body">
            {filter === "new" ? "ახალი მოთხოვნა არ არის." : "ჩანაწერი არ არის."}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((row) => (
            <li
              key={row.id}
              className={`rounded-lg border bg-surface p-4 ${
                row.status === "new" ? "border-accent/40" : "border-border opacity-75"
              }`}
            >
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{row.name}</span>
                    {row.status === "new" && (
                      <span className="rounded-sm bg-accent px-1.5 py-0.5 text-2xs font-medium text-accent-ink">
                        ახალი
                      </span>
                    )}
                    <span className="text-xs text-muted">{formatDate(row.createdAt)}</span>
                  </div>

                  <a
                    href={toTelHref(row.phone)}
                    className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {formatGeorgianPhone(row.phone)}
                  </a>

                  {row.productTitle && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                      {row.productTitle}
                      {row.productId && (
                        <Link
                          href={`/ka/products/${row.productId}`}
                          target="_blank"
                          className="text-accent hover:underline"
                          aria-label="პროდუქტის ნახვა"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </p>
                  )}

                  {/* რომელ რედაქციაზე დათანხმდა: დავის შემთხვევაში ეს არის მტკიცებულება */}
                  {row.termsVersion && (
                    <p className="mt-1.5 text-xs text-muted">
                      წესებზე დათანხმდა, ვერსია {row.termsVersion}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {row.status === "new" ? (
                    <button
                      onClick={() => setStatus(row, "done")}
                      disabled={busyId === row.id}
                      className="flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-medium text-body transition-colors hover:border-success hover:text-success"
                    >
                      <Check className="h-3.5 w-3.5" />
                      დამუშავებულია
                    </button>
                  ) : (
                    <button
                      onClick={() => setStatus(row, "new")}
                      disabled={busyId === row.id}
                      className="flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-medium text-muted transition-colors hover:text-ink"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      დაბრუნება
                    </button>
                  )}
                  <button
                    onClick={() => remove(row)}
                    disabled={busyId === row.id}
                    className="rounded-md p-2 text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                    aria-label="წაშლა"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
