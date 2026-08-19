"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { collection, doc, getDoc, getDocs, orderBy, query, setDoc } from "firebase/firestore";
import { ArrowLeft, ArrowRight, Check, ImagePlus, Loader2, Save, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { revalidatePublicPages } from "@/lib/admin-api";
import { toLocalizedString } from "@/lib/i18n";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { compressImage } from "@/lib/image-compress";
import LocalizedField from "@/components/admin/LocalizedField";
import type { HomeSettings, LocalizedString } from "@/types";

const EMPTY: LocalizedString = { ka: "", en: "", ru: "" };

const BLANK: HomeSettings = {
  heroTitle: EMPTY,
  heroSubtitle: EMPTY,
  heroCtaLabel: EMPTY,
  heroCtaHref: "/catalog",
  heroImageUrl: "",
  heroSlides: [],
  featuredProductIds: [],
};

type ProductOption = { id: string; title: string };

export default function AdminHomeSettingsPage() {
  const [form, setForm] = useState<HomeSettings>(BLANK);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const { getIdToken } = useAuth();

  useEffect(() => {
    async function load() {
      try {
        const [homeSnap, prodSnap] = await Promise.all([
          getDoc(doc(db, "settings", "home")),
          getDocs(query(collection(db, "products"), orderBy("createdAt", "desc"))),
        ]);

        if (homeSnap.exists()) {
          const d = homeSnap.data();
          setForm({
            heroTitle: toLocalizedString(d.heroTitle),
            heroSubtitle: toLocalizedString(d.heroSubtitle),
            heroCtaLabel: toLocalizedString(d.heroCtaLabel),
            heroCtaHref: d.heroCtaHref ?? "/catalog",
            heroImageUrl: d.heroImageUrl ?? "",
            heroSlides: Array.isArray(d.heroSlides) ? d.heroSlides : [],
            featuredProductIds: Array.isArray(d.featuredProductIds) ? d.featuredProductIds : [],
          });
        }

        setProducts(
          prodSnap.docs.map((p) => ({
            id: p.id,
            title: toLocalizedString(p.data().title).ka || p.id,
          })),
        );
      } catch {
        setError("მონაცემები ვერ ჩაიტვირთა");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleSlideUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setUploading(true);
    setError("");
    const uploaded: string[] = [];

    // თანმიმდევრობით — მობილურზე პარალელური canvas ოპერაციები ბრაუზერს აგდებს
    for (const file of files) {
      try {
        const compressed = await compressImage(file, 2000);
        const { secureUrl } = await uploadToCloudinary(compressed);
        uploaded.push(secureUrl);
      } catch (err) {
        setError(err instanceof Error ? err.message : "ატვირთვა ვერ მოხერხდა");
      }
    }

    if (uploaded.length > 0) {
      setForm((f) => ({ ...f, heroSlides: [...f.heroSlides, ...uploaded] }));
    }
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  function moveSlide(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= form.heroSlides.length) return;
    const next = [...form.heroSlides];
    [next[index], next[target]] = [next[target], next[index]];
    setForm({ ...form, heroSlides: next });
  }

  function toggleFeatured(id: string) {
    setForm((f) => ({
      ...f,
      featuredProductIds: f.featuredProductIds.includes(id)
        ? f.featuredProductIds.filter((x) => x !== id)
        : [...f.featuredProductIds, id],
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      await setDoc(doc(db, "settings", "home"), form, { merge: true });
      await revalidatePublicPages(getIdToken, "home");
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("შენახვა ვერ მოხერხდა");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  const inputClass =
    "w-full rounded-sm border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-accent";

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-6 pb-24">
      <header>
        <h1 className="text-xl font-semibold text-ink">მთავარი გვერდი</h1>
        <p className="mt-1 text-sm text-muted">ბანერები, სათაურები და გამორჩეული პროდუქტები</p>
      </header>

      <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">ბანერის სლაიდები</h2>
        <p className="text-xs text-muted">
          პირველი სლაიდი პირველად ჩანს. რეკომენდებული ზომა: 2000×1000 პიქსელი ან მეტი.
        </p>

        {form.heroSlides.length > 0 && (
          <ul className="space-y-2">
            {form.heroSlides.map((url, index) => (
              <li key={url} className="flex items-center gap-3 rounded-md border border-border p-2">
                <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-sm bg-surface-alt">
                  <Image src={url} alt="" fill sizes="96px" className="object-cover" />
                </div>
                <span className="flex-1 text-xs text-muted">სლაიდი {index + 1}</span>
                <button
                  type="button"
                  onClick={() => moveSlide(index, -1)}
                  disabled={index === 0}
                  className="rounded-sm p-1.5 text-muted transition-colors hover:text-ink disabled:opacity-30"
                  aria-label="ზემოთ"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSlide(index, 1)}
                  disabled={index === form.heroSlides.length - 1}
                  className="rounded-sm p-1.5 text-muted transition-colors hover:text-ink disabled:opacity-30"
                  aria-label="ქვემოთ"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      heroSlides: form.heroSlides.filter((_, i) => i !== index),
                    })
                  }
                  className="rounded-sm p-1.5 text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                  aria-label="წაშლა"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-border-strong bg-surface-alt py-4 text-sm text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
        >
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <ImagePlus className="h-5 w-5" />
          )}
          {uploading ? "იტვირთება..." : "სლაიდის დამატება"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleSlideUpload}
          className="hidden"
        />
      </section>

      <section className="space-y-5 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">ბანერის ტექსტი</h2>

        <LocalizedField
          label="სათაური"
          value={form.heroTitle}
          onChange={(heroTitle) => setForm({ ...form, heroTitle })}
        />
        <LocalizedField
          label="ქვესათაური"
          multiline
          value={form.heroSubtitle}
          onChange={(heroSubtitle) => setForm({ ...form, heroSubtitle })}
        />
        <LocalizedField
          label="ღილაკის ტექსტი"
          value={form.heroCtaLabel}
          onChange={(heroCtaLabel) => setForm({ ...form, heroCtaLabel })}
        />

        <div>
          <label htmlFor="cta-href" className="mb-1.5 block text-sm font-medium text-ink">
            ღილაკის ბმული
          </label>
          <input
            id="cta-href"
            type="text"
            value={form.heroCtaHref}
            onChange={(e) => setForm({ ...form, heroCtaHref: e.target.value })}
            placeholder="/catalog"
            className={inputClass}
          />
          <p className="mt-1 text-xs text-muted">
            ენის პრეფიქსის გარეშე. მაგ. /catalog ან /category/televizorebi
          </p>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">გამორჩეული პროდუქტები</h2>
        <p className="mt-1 text-xs text-muted">
          თუ არცერთს მონიშნავთ, მთავარზე ავტომატურად უახლესები გამოჩნდება.
        </p>

        {products.length === 0 ? (
          <p className="mt-3 text-sm text-muted">პროდუქტები ჯერ არ არის.</p>
        ) : (
          <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto">
            {products.map((p) => (
              <li key={p.id}>
                <label className="flex items-center gap-2.5 rounded-sm px-2 py-1.5 transition-colors hover:bg-surface-alt">
                  <input
                    type="checkbox"
                    checked={form.featuredProductIds.includes(p.id)}
                    onChange={() => toggleFeatured(p.id)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span className="truncate text-sm text-body">{p.title}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && <p className="rounded-sm bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface p-3 lg:pl-60">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center justify-center gap-2 rounded-md bg-accent px-6 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            შენახვა
          </button>
          {saved && (
            <span className="flex items-center gap-1.5 text-sm text-success">
              <Check className="h-4 w-4" />
              შენახულია
            </span>
          )}
        </div>
      </div>
    </form>
  );
}
