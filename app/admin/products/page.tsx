"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import { Eye, EyeOff, ImageOff, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { revalidatePublicPages } from "@/lib/admin-api";
import { formatPrice, toLocalizedString } from "@/lib/i18n";
import type { Category, LocalizedString } from "@/types";

type Row = {
  id: string;
  title: LocalizedString;
  categoryId: string;
  images: string[];
  price: number | null;
  isNegotiable: boolean;
  inStock: boolean;
  isActive: boolean;
};

export default function AdminProductsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const { getIdToken } = useAuth();

  useEffect(() => {
    async function load() {
      try {
        const [prodSnap, catSnap] = await Promise.all([
          getDocs(query(collection(db, "products"), orderBy("createdAt", "desc"))),
          getDocs(query(collection(db, "categories"), orderBy("priority"))),
        ]);

        setRows(
          prodSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: toLocalizedString(data.title),
              categoryId: data.categoryId ?? "",
              images: Array.isArray(data.images) ? data.images : [],
              price: typeof data.price === "number" ? data.price : null,
              isNegotiable: Boolean(data.isNegotiable),
              inStock: data.inStock !== false,
              isActive: data.isActive !== false,
            };
          }),
        );

        setCategories(
          catSnap.docs.map((d) => ({
            id: d.id,
            slug: d.data().slug ?? d.id,
            name: toLocalizedString(d.data().name),
            imageUrl: d.data().imageUrl ?? "",
            priority: d.data().priority ?? 0,
            purchaseMode: d.data().purchaseMode === "quote" ? "quote" : "cart",
            isActive: d.data().isActive !== false,
            isBulky: d.data().isBulky === true,
          })),
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const categoryNames = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name.ka])),
    [categories],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (categoryFilter && r.categoryId !== categoryFilter) return false;
      if (!term) return true;
      return (
        r.title.ka.toLowerCase().includes(term) ||
        r.title.en.toLowerCase().includes(term) ||
        r.id.includes(term)
      );
    });
  }, [rows, search, categoryFilter]);

  async function toggleActive(row: Row) {
    setBusyId(row.id);
    try {
      await updateDoc(doc(db, "products", row.id), { isActive: !row.isActive });
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, isActive: !r.isActive } : r)),
      );
      await revalidatePublicPages(getIdToken, "products");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(row: Row) {
    if (!confirm(`წავშალოთ "${row.title.ka}"?\n\nეს შეუქცევადია.`)) return;
    setBusyId(row.id);
    try {
      await deleteDoc(doc(db, "products", row.id));
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      await revalidatePublicPages(getIdToken, "products");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">პროდუქტები</h1>
          <p className="mt-1 text-sm text-muted">
            {loading ? "იტვირთება..." : `${filtered.length} / ${rows.length}`}
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="flex items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" />
          დამატება
        </Link>
      </header>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ძებნა დასახელებით..."
            className="w-full rounded-sm border border-border bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none transition-colors focus:border-accent"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-sm border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-accent"
        >
          <option value="">ყველა კატეგორია</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name.ka}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center">
          <p className="text-sm text-body">
            {rows.length === 0 ? "პროდუქტები ჯერ არ არის." : "ვერაფერი მოიძებნა."}
          </p>
          {rows.length === 0 && (
            <Link
              href="/admin/products/new"
              className="mt-3 inline-block text-sm font-medium text-accent hover:underline"
            >
              პირველი პროდუქტის დამატება
            </Link>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {filtered.map((row) => (
            <li
              key={row.id}
              className={`flex items-center gap-3 p-3 ${row.isActive ? "" : "opacity-55"}`}
            >
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-sm border border-border bg-surface-alt">
                {row.images[0] ? (
                  <Image
                    src={row.images[0]}
                    alt=""
                    fill
                    sizes="56px"
                    className="object-contain"
                  />
                ) : (
                  <ImageOff className="absolute inset-0 m-auto h-4 w-4 text-muted" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                {/*
                  ⚠ პანელში სია მკვრივი უნდა იყოს, ამიტომ ჭრა რჩება —
                  სამაგიეროდ სრული დასახელება `title`-ში ზის და კურსორის
                  შეჩერებაზე ჩანს. ფაუნდერები სათაურშივე წერენ საჩუქრის
                  პირობას და მისი გადამოწმება პანელიდანაც უნდა შეიძლებოდეს.
                */}
                <p className="truncate text-sm font-medium text-ink" title={row.title.ka}>
                  {row.title.ka}
                </p>
                <p className="truncate text-xs text-muted">
                  {categoryNames.get(row.categoryId) ?? "კატეგორიის გარეშე"}
                  {!row.inStock && " · არ არის მარაგში"}
                </p>
              </div>

              <span className="shrink-0 text-sm font-semibold text-ink">
                {row.isNegotiable || row.price === null
                  ? "შეთანხმებით"
                  : formatPrice(row.price)}
              </span>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => toggleActive(row)}
                  disabled={busyId === row.id}
                  className="rounded-sm p-2 text-muted transition-colors hover:bg-surface-alt hover:text-ink"
                  title={row.isActive ? "დამალვა საიტზე" : "საიტზე გამოჩენა"}
                >
                  {row.isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
                <Link
                  href={`/admin/products/${row.id}`}
                  className="rounded-sm p-2 text-muted transition-colors hover:bg-surface-alt hover:text-ink"
                  aria-label="რედაქტირება"
                >
                  <Pencil className="h-4 w-4" />
                </Link>
                <button
                  onClick={() => handleDelete(row)}
                  disabled={busyId === row.id}
                  className="rounded-sm p-2 text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                  aria-label="წაშლა"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
