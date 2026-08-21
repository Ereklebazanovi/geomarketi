"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { Check, Loader2, Save } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { revalidatePublicPages } from "@/lib/admin-api";
import { toLocalizedString } from "@/lib/i18n";
import { georgianToSlug } from "@/lib/slugify";
import LocalizedField from "@/components/admin/LocalizedField";
import ImageUploader from "@/components/admin/ImageUploader";
import type { LocalizedString } from "@/types";

const EMPTY: LocalizedString = { ka: "", en: "", ru: "" };

/**
 * ბლოგის პოსტის რედაქტორი.
 *
 * ⚠ ტექსტი HTML-ია და არა ვიზუალური რედაქტორი. მიზეზი: ვიზუალური
 * რედაქტორი ცალკე ბიბლიოთეკაა და ეტაპი I-ის მოცულობაში „ასატვირთი პანელი"
 * წერია. მარტივი ტეგები (h2, p, ul, a, img) საკმარისია და გამოტანამდე
 * ტექსტი ისედაც იწმინდება.
 *
 * ⚠ slug დოკუმენტის იდენტიფიკატორია და შენახვის შემდეგ აღარ იცვლება:
 * მისი შეცვლა ძველ ბმულებს გატეხავდა.
 */
export default function BlogForm({ postId }: { postId?: string }) {
  const router = useRouter();
  const { getIdToken } = useAuth();

  const [title, setTitle] = useState<LocalizedString>(EMPTY);
  const [excerpt, setExcerpt] = useState<LocalizedString>(EMPTY);
  const [body, setBody] = useState<LocalizedString>(EMPTY);
  const [coverImage, setCoverImage] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [publishedAt, setPublishedAt] = useState<number>(0);

  const [loading, setLoading] = useState(Boolean(postId));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!postId) return;
    let cancelled = false;

    async function load() {
      try {
        const snap = await getDoc(doc(db, "blog", postId as string));
        if (cancelled) return;
        if (!snap.exists()) {
          setError("პოსტი ვერ მოიძებნა");
          return;
        }
        const d = snap.data();
        setTitle(toLocalizedString(d.title));
        setExcerpt(toLocalizedString(d.excerpt));
        setBody(toLocalizedString(d.body));
        setCoverImage(typeof d.coverImage === "string" ? d.coverImage : "");
        setIsPublished(d.isPublished === true);
        setPublishedAt(d.publishedAt?.toMillis?.() ?? 0);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [postId]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!title.ka.trim()) {
      setError("ქართული სათაური აუცილებელია");
      return;
    }

    const id = postId ?? georgianToSlug(title.ka);
    if (!id) {
      setError("სათაურიდან მისამართი ვერ შეიქმნა");
      return;
    }

    setSaving(true);
    try {
      /*
        publishedAt პირველი გამოქვეყნებისას ეწერება და შემდეგ არ იცვლება:
        რედაქტირება სტატიას სიის თავში არ უნდა ხტუნავდეს.
      */
      const stamp = publishedAt || Date.now();

      await setDoc(
        doc(db, "blog", id),
        {
          slug: id,
          title,
          excerpt,
          body,
          coverImage,
          isPublished,
          publishedAt: Timestamp.fromMillis(stamp),
        },
        { merge: true },
      );

      setPublishedAt(stamp);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);

      await revalidatePublicPages(getIdToken, "blog");

      if (!postId) router.replace(`/admin/blog/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "შენახვა ვერ მოხერხდა");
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

  const bodyFieldClass =
    "w-full rounded-md border border-border bg-surface px-3 py-2.5 font-mono text-xs leading-relaxed text-ink outline-none transition-colors focus:border-accent";

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-ink">
          {postId ? "პოსტის რედაქტირება" : "ახალი პოსტი"}
        </h1>
        <button
          type="submit"
          disabled={saving}
          className="flex shrink-0 items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : saved ? (
            <Check className="h-4 w-4" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          შენახვა
        </button>
      </header>

      {error && (
        <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>
      )}

      <div className="space-y-5 rounded-lg border border-border bg-surface p-5">
        <LocalizedField label="სათაური" value={title} onChange={setTitle} required />
        <LocalizedField label="მოკლე აღწერა" value={excerpt} onChange={setExcerpt} multiline />
        <ImageUploader value={coverImage} onChange={setCoverImage} label="ყდის სურათი" />
      </div>

      <div className="space-y-3 rounded-lg border border-border bg-surface p-5">
        <div>
          <span className="text-sm font-medium text-ink">ტექსტი</span>
          <p className="mt-0.5 text-xs text-muted">
            მარტივი HTML: &lt;p&gt;, &lt;h2&gt;, &lt;ul&gt;, &lt;li&gt;, &lt;a&gt;,
            &lt;img&gt;. საშიში ტეგები გამოტანისას ავტომატურად იჭრება.
          </p>
        </div>

        {(["ka", "en", "ru"] as const).map((lang) => (
          <div key={lang}>
            <label
              htmlFor={`body-${lang}`}
              className="mb-1 block text-2xs uppercase tracking-widest text-muted"
            >
              {lang}
            </label>
            <textarea
              id={`body-${lang}`}
              rows={lang === "ka" ? 14 : 8}
              value={body[lang]}
              onChange={(e) => setBody({ ...body, [lang]: e.target.value })}
              className={bodyFieldClass}
              placeholder="<p>ტექსტი...</p>"
            />
          </div>
        ))}
      </div>

      <label className="flex items-center gap-2.5 rounded-lg border border-border bg-surface p-5">
        <input
          type="checkbox"
          checked={isPublished}
          onChange={(e) => setIsPublished(e.target.checked)}
          className="h-4 w-4 accent-accent"
        />
        <span className="text-sm text-ink">გამოქვეყნებული</span>
        <span className="text-xs text-muted">
          მოხსნილი პოსტი საიტზე არ ჩანს და პირდაპირი ბმულითაც არ იხსნება
        </span>
      </label>
    </form>
  );
}
