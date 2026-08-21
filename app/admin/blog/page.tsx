"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
} from "firebase/firestore";
import { Eye, EyeOff, FileText, Loader2, PlusSquare, Trash2 } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { revalidatePublicPages } from "@/lib/admin-api";
import { toLocalizedString } from "@/lib/i18n";

type Row = {
  id: string;
  title: string;
  isPublished: boolean;
  publishedAt: number;
};

function formatDate(ms: number): string {
  if (!ms) return "";
  return new Intl.DateTimeFormat("ka-GE", { dateStyle: "medium" }).format(new Date(ms));
}

/**
 * ბლოგის პოსტების სია.
 *
 * წაკითხვა კლიენტის SDK-ით: `blog` კოლექცია საჯაროდ იკითხება, ჩაწერა კი
 * მხოლოდ ადმინს შეუძლია — იგივე მოდელი, რაც პროდუქტებსა და კატეგორიებზეა.
 */
export default function AdminBlogPage() {
  const { getIdToken } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const snap = await getDocs(query(collection(db, "blog"), orderBy("publishedAt", "desc")));
        if (cancelled) return;
        setRows(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: toLocalizedString(data.title).ka || d.id,
              isPublished: data.isPublished === true,
              publishedAt: data.publishedAt?.toMillis?.() ?? 0,
            };
          }),
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function remove(row: Row) {
    if (!confirm(`წავშალოთ პოსტი: ${row.title}?`)) return;
    setBusyId(row.id);
    try {
      await deleteDoc(doc(db, "blog", row.id));
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      await revalidatePublicPages(getIdToken, "blog");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">ბლოგი</h1>
          <p className="mt-1 text-sm text-muted">სიახლეები და სტატიები საიტისთვის</p>
        </div>
        <Link
          href="/admin/blog/new"
          className="flex shrink-0 items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
        >
          <PlusSquare className="h-4 w-4" />
          ახალი პოსტი
        </Link>
      </header>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center">
          <FileText className="mx-auto h-7 w-7 text-muted" />
          <p className="mt-3 text-sm text-body">პოსტი ჯერ არ არის.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                  row.isPublished ? "bg-success-soft" : "bg-surface-alt"
                }`}
                title={row.isPublished ? "გამოქვეყნებული" : "დამალული"}
              >
                {row.isPublished ? (
                  <Eye className="h-4 w-4 text-success" />
                ) : (
                  <EyeOff className="h-4 w-4 text-muted" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <Link
                  href={`/admin/blog/${row.id}`}
                  className="block truncate text-sm font-medium text-ink transition-colors hover:text-accent"
                >
                  {row.title}
                </Link>
                {row.publishedAt > 0 && (
                  <p className="text-xs text-muted">{formatDate(row.publishedAt)}</p>
                )}
              </div>

              <button
                onClick={() => remove(row)}
                disabled={busyId === row.id}
                className="shrink-0 rounded-md p-2 text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-60"
                aria-label="წაშლა"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
