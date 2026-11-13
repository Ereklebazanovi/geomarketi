"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { revalidatePublicPages } from "@/lib/admin-api";
import { georgianToSlug } from "@/lib/slugify";
import { isFacebookNonVideo, videoEmbed } from "@/lib/video-embed";
import { toLocalizedString } from "@/lib/i18n";
import LocalizedField from "@/components/admin/LocalizedField";
import MultiImageUploader from "@/components/admin/MultiImageUploader";
import SpecsEditor from "@/components/admin/SpecsEditor";
import type { Category, LocalizedString, ProductSpec } from "@/types";

const EMPTY: LocalizedString = { ka: "", en: "", ru: "" };

type FormState = {
  title: LocalizedString;
  description: LocalizedString;
  categoryId: string;
  brand: string;
  sku: string;
  images: string[];
  price: string;
  oldPrice: string;
  isNegotiable: boolean;
  inStock: boolean;
  isActive: boolean;
  videoUrl: string;
  specs: ProductSpec[];
};

const BLANK: FormState = {
  title: EMPTY,
  description: EMPTY,
  categoryId: "",
  brand: "",
  sku: "",
  images: [],
  price: "",
  oldPrice: "",
  isNegotiable: false,
  inStock: true,
  isActive: true,
  videoUrl: "",
  specs: [],
};

/** slug უნიკალურობა ბაზაში — კატეგორიებისგან განსხვავებით პროდუქტები ბევრია, ყველას არ ვწამოიღებთ. */
async function makeUniqueSlug(base: string): Promise<string> {
  const root = georgianToSlug(base) || "product";
  let candidate = root;
  let n = 2;

  // პრაქტიკაში 1-2 იტერაცია; ლიმიტი უსასრულო ციკლს იცავს
  for (let i = 0; i < 20; i++) {
    const snap = await getDoc(doc(db, "products", candidate));
    if (!snap.exists()) return candidate;
    candidate = `${root}-${n++}`;
  }
  return `${root}-${Date.now()}`;
}

function parsePrice(value: string): number | null {
  const clean = value.replace(/\s/g, "").replace(",", ".");
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export default function ProductForm({ productId }: { productId?: string }) {
  const [form, setForm] = useState<FormState>(BLANK);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(Boolean(productId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const { getIdToken } = useAuth();

  const isEdit = Boolean(productId);

  useEffect(() => {
    getDocs(query(collection(db, "categories"), orderBy("priority")))
      .then((snap) =>
        setCategories(
          snap.docs.map((d) => ({
            id: d.id,
            slug: d.data().slug ?? d.id,
            name: toLocalizedString(d.data().name),
            imageUrl: d.data().imageUrl ?? "",
            priority: d.data().priority ?? 0,
            purchaseMode: d.data().purchaseMode === "quote" ? "quote" : "cart",
            isActive: d.data().isActive !== false,
            isBulky: d.data().isBulky === true,
          })),
        ),
      )
      .catch(() => setError("კატეგორიები ვერ ჩაიტვირთა"));
  }, []);

  useEffect(() => {
    if (!productId) return;
    getDoc(doc(db, "products", productId))
      .then((snap) => {
        if (!snap.exists()) {
          setError("პროდუქტი ვერ მოიძებნა");
          return;
        }
        const d = snap.data();
        setForm({
          title: toLocalizedString(d.title),
          description: toLocalizedString(d.description),
          categoryId: d.categoryId ?? "",
          brand: d.brand ?? "",
          sku: d.sku ?? "",
          images: Array.isArray(d.images) ? d.images : [],
          price: d.price === null || d.price === undefined ? "" : String(d.price),
          oldPrice: d.oldPrice === null || d.oldPrice === undefined ? "" : String(d.oldPrice),
          isNegotiable: Boolean(d.isNegotiable),
          inStock: d.inStock !== false,
          isActive: d.isActive !== false,
          videoUrl: d.videoUrl ?? d.youtubeUrl ?? "",
          specs: Array.isArray(d.specs)
            ? d.specs.map((s: Record<string, unknown>) => ({
                key: toLocalizedString(s.key),
                value: toLocalizedString(s.value),
              }))
            : [],
        });
      })
      .catch(() => setError("პროდუქტი ვერ ჩაიტვირთა"))
      .finally(() => setLoading(false));
  }, [productId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!form.title.ka.trim()) return setError("ქართული დასახელება სავალდებულოა");
    if (!form.categoryId) return setError("აირჩიეთ კატეგორია");
    if (form.images.length === 0) return setError("მინიმუმ ერთი ფოტო დაამატეთ");

    const price = parsePrice(form.price);
    if (!form.isNegotiable && price === null) {
      return setError('მიუთითეთ ფასი, ან მონიშნეთ "შეთანხმებით"');
    }

    setError("");
    setSaving(true);

    try {
      // ცარიელ მახასიათებლებს არ ვინახავთ
      const specs = form.specs.filter((s) => s.key.ka.trim() && s.value.ka.trim());

      const payload = {
        title: form.title,
        description: form.description,
        categoryId: form.categoryId,
        brand: form.brand.trim(),
        sku: form.sku.trim(),
        images: form.images,
        price,
        oldPrice: parsePrice(form.oldPrice),
        isNegotiable: form.isNegotiable,
        inStock: form.inStock,
        isActive: form.isActive,
        videoUrl: form.videoUrl.trim(),
        specs,
        updatedAt: serverTimestamp(),
      };

      if (productId) {
        // slug არ იცვლება — ინდექსირებული ბმულები რომ არ გატყდეს
        await updateDoc(doc(db, "products", productId), payload);
      } else {
        const slug = await makeUniqueSlug(form.title.ka);
        await setDoc(doc(db, "products", slug), {
          ...payload,
          slug,
          createdAt: serverTimestamp(),
        });
      }

      await revalidatePublicPages(getIdToken, "products");
      router.push("/admin/products");
    } catch (err) {
      console.error(err);
      setError("შენახვა ვერ მოხერხდა");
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
    "w-full rounded-sm border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-accent";

  /*
    ⚠ FB-ის პროფილის/გვერდის ბმულს ცალკე, ყვითელი შეტყობინება აქვს: საიტზე
    ღილაკი („ვიდეოები Facebook-ზე“) გამოჩნდება, მაგრამ მყიდველს ვიდეოს
    ნაცვლად გვერდი დახვდება. ადრე ამომცნობი ნებისმიერ FB ბმულს „ვიდეოდ“
    თვლიდა და მწვანედ წერდა „ამოცნობილია“, ამიტომ 7 პროდუქტზე პროფილის
    ბმული ჩაიწერა, საიტზე კი „Video Unavailable“ ჩანდა.
  */
  const videoStatus = (() => {
    if (!form.videoUrl.trim()) {
      return {
        tone: "text-muted",
        text: "არასავალდებულოა. YouTube-ის ვიდეო გვერდზე ჩაშენდება, Facebook-ის ვიდეო ღილაკად გამოჩნდება",
      };
    }
    if (isFacebookNonVideo(form.videoUrl)) {
      return {
        tone: "text-warning",
        text: "ეს Facebook-ის გვერდის ან პროფილის ბმულია და არა კონკრეტული ვიდეოსი. საიტზე ღილაკი „ვიდეოები Facebook-ზე“ გამოჩნდება და ამ გვერდს გახსნის. უკეთესია თავად ვიდეოს ბმული: გახსენით ვიდეო, დააჭირეთ „გაზიარება“ → „ბმულის კოპირება“ და ჩასვით აქ",
      };
    }
    const embed = videoEmbed(form.videoUrl);
    if (!embed) {
      return {
        tone: "text-danger",
        text: "ბმული ვერ ამოვიცანი. დააკოპირეთ ვიდეოს მისამართი Facebook-იდან ან YouTube-იდან",
      };
    }
    return {
      tone: "text-success",
      text:
        embed.provider === "facebook"
          ? "Facebook-ის ვიდეო ამოცნობილია. საიტზე ღილაკად გამოჩნდება („ვიდეოს ნახვა Facebook-ზე“), რადგან Facebook სხვა საიტზე ჩასმას ხშირად ბლოკავს"
          : "YouTube-ის ვიდეო ამოცნობილია, გვერდზე ჩაშენდება",
    };
  })();

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-6 pb-24">
      <header className="flex items-center gap-3">
        <Link
          href="/admin/products"
          className="rounded-sm p-2 text-muted transition-colors hover:bg-surface-alt hover:text-ink"
          aria-label="უკან"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-semibold text-ink">
          {isEdit ? "პროდუქტის რედაქტირება" : "ახალი პროდუქტი"}
        </h1>
      </header>

      <section className="space-y-5 rounded-lg border border-border bg-surface p-5">
        <LocalizedField
          label="დასახელება"
          required
          value={form.title}
          onChange={(title) => setForm({ ...form, title })}
          placeholder="მაგ. სარეცხი მანქანა Samsung WW70AG4"
        />

        <div>
          <label htmlFor="category" className="mb-1.5 block text-sm font-medium text-ink">
            კატეგორია <span className="text-danger">*</span>
          </label>
          <select
            id="category"
            value={form.categoryId}
            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
            className={inputClass}
          >
            <option value="">აირჩიეთ</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name.ka}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="brand" className="mb-1.5 block text-sm font-medium text-ink">
              ბრენდი
            </label>
            <input
              id="brand"
              type="text"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="Samsung"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-muted">ფილტრში გამოჩნდება</p>
          </div>
          <div>
            <label htmlFor="sku" className="mb-1.5 block text-sm font-medium text-ink">
              არტიკული (SKU)
            </label>
            <input
              id="sku"
              type="text"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              placeholder="WW70J5210HW"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-muted">
              მოდელის ან საწყობის კოდი. ძებნა მასზეც მუშაობს. არასავალდებულოა
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-surface p-5">
        <MultiImageUploader
          value={form.images}
          onChange={(images) => setForm({ ...form, images })}
        />
      </section>

      <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="price" className="mb-1.5 block text-sm font-medium text-ink">
              ფასი (₾)
            </label>
            <input
              id="price"
              type="text"
              inputMode="decimal"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              disabled={form.isNegotiable}
              className={`${inputClass} disabled:bg-surface-alt disabled:text-muted`}
            />
          </div>
          <div>
            <label htmlFor="oldPrice" className="mb-1.5 block text-sm font-medium text-ink">
              ძველი ფასი (₾)
            </label>
            <input
              id="oldPrice"
              type="text"
              inputMode="decimal"
              value={form.oldPrice}
              onChange={(e) => setForm({ ...form, oldPrice: e.target.value })}
              disabled={form.isNegotiable}
              className={`${inputClass} disabled:bg-surface-alt disabled:text-muted`}
            />
            <p className="mt-1 text-xs text-muted">ფასდაკლების ბეჯისთვის</p>
          </div>
        </div>

        <div className="space-y-3.5">
          <label className="flex gap-2.5">
            <input
              type="checkbox"
              checked={form.isNegotiable}
              onChange={(e) => setForm({ ...form, isNegotiable: e.target.checked })}
              className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
            />
            <span>
              <span className="block text-sm text-ink">ფასი შეთანხმებით</span>
              <span className="block text-xs text-muted">
                ფასის ველები გამოირთვება, გვერდზე ციფრის ნაცვლად „ფასი შეთანხმებით“ დაიწერება
              </span>
            </span>
          </label>
          <label className="flex gap-2.5">
            <input
              type="checkbox"
              checked={form.inStock}
              onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
              className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
            />
            <span>
              <span className="block text-sm text-ink">მარაგშია</span>
              <span className="block text-xs text-muted">
                პროდუქტის გვერდზე „მარაგშია“ ან „არ არის მარაგში“ დაიწერება. კატალოგის ფილტრიც ამას
                კითხულობს
              </span>
            </span>
          </label>
          <label className="flex gap-2.5">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
            />
            <span>
              <span className="block text-sm text-ink">საიტზე ჩანს</span>
              <span className="block text-xs text-muted">
                მოხსენით, თუ პროდუქტი ჯერ არაა გამზადებული. შენახვა მაინც შეიძლება, უბრალოდ საიტზე
                არავინ დაინახავს
              </span>
            </span>
          </label>
        </div>
      </section>

      <section className="space-y-5 rounded-lg border border-border bg-surface p-5">
        <LocalizedField
          label="აღწერა"
          multiline
          value={form.description}
          onChange={(description) => setForm({ ...form, description })}
        />
        <SpecsEditor
          value={form.specs}
          onChange={(specs) => setForm({ ...form, specs })}
          description={form.description.ka}
        />
        <div>
          <label htmlFor="video" className="mb-1.5 block text-sm font-medium text-ink">
            ვიდეო (Facebook ან YouTube)
          </label>
          <input
            id="video"
            type="url"
            value={form.videoUrl}
            onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
            placeholder="https://www.facebook.com/geomarti/videos/..."
            className={inputClass}
          />
          {/*
            ბმულის ამოცნობა აკრეფისთანავე. უამისოდ ადმინი ჩასვამდა მისამართს,
            შეინახავდა და ვერასდროს გაიგებდა, რომ გვერდზე ვიდეო არ გამოჩნდა.
          */}
          <p className={`mt-1 text-xs ${videoStatus.tone}`}>{videoStatus.text}</p>
        </div>
      </section>

      {error && (
        <p className="rounded-sm bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>
      )}

      {/* მობილურზე ფორმა გრძელია — შენახვა ყოველთვის ხელმისაწვდომი უნდა იყოს */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface p-3 lg:pl-60">
        <div className="mx-auto flex max-w-3xl gap-3">
          <button
            type="submit"
            disabled={saving}
            className="flex flex-1 items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEdit ? "შენახვა" : "დამატება"}
          </button>
          <Link
            href="/admin/products"
            className="rounded-md border border-border px-4 py-2.5 text-sm font-medium text-body transition-colors hover:border-border-strong"
          >
            გაუქმება
          </Link>
        </div>
      </div>
    </form>
  );
}
