"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  ImageOff,
  Loader2,
  Pencil,
  Plus,
  ShoppingCart,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { revalidatePublicPages } from "@/lib/admin-api";
import { uniqueSlug } from "@/lib/slugify";
import { toLocalizedString } from "@/lib/i18n";
import ImageUploader from "@/components/admin/ImageUploader";
import LocalizedField from "@/components/admin/LocalizedField";
import type { Category, LocalizedString, PurchaseMode } from "@/types";

const EMPTY_LOCALIZED: LocalizedString = { ka: "", en: "", ru: "" };

type FormState = {
  id: string | null;
  slug: string;
  name: LocalizedString;
  description: LocalizedString;
  imageUrl: string;
  purchaseMode: PurchaseMode;
  isActive: boolean;
  isBulky: boolean;
  priority: number;
};

/*
  ⚠ `purchaseMode` ახალი კატეგორიისთვის ყოველთვის "quote"-ია — fail-closed.
  კალათა შეგნებული არჩევანით უნდა ჩაირთოს და არა შემთხვევით.

  ისტორია, რომ მეორედ არ გავიმეოროთ: 2026-09-03-ს არჩევანი ფორმიდან
  ამოვიღეთ, რადგან ორივე რეჟიმი ერთნაირად იქცეოდა (ProductDetailClient
  ორივეზე ლიდ-ფორმას ხსნიდა). 2026-09-17-ს ეტაპი II-ის კალათასთან ერთად
  დაბრუნდა — და მაშინვე გამოჩნდა, რომ `ProductDetailClient`-საც სჭირდებოდა
  ნამდვილი „კალათაში დამატება", რომელიც იმავე დღეს დაემატა.
*/
const BLANK_FORM: FormState = {
  id: null,
  slug: "",
  name: EMPTY_LOCALIZED,
  description: EMPTY_LOCALIZED,
  imageUrl: "",
  purchaseMode: "quote",
  isActive: true,
  /* მსხვილგაბარიტიანი — მიწოდებას ოპერატორი ათანხმებს. ნაგულისხმევად ჩვეულებრივი ტექნიკაა */
  isBulky: false,
  priority: 0,
};

function fromDoc(id: string, data: Record<string, unknown>): Category {
  return {
    id,
    slug: typeof data.slug === "string" ? data.slug : id,
    name: toLocalizedString(data.name),
    description: toLocalizedString(data.description),
    imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : "",
    priority: typeof data.priority === "number" ? data.priority : 0,
    purchaseMode: data.purchaseMode === "quote" ? "quote" : "cart",
    isActive: data.isActive !== false,
    isBulky: data.isBulky === true,
  };
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const { getIdToken } = useAuth();

  useEffect(() => {
    const q = query(collection(db, "categories"), orderBy("priority"));
    return onSnapshot(
      q,
      (snap) => {
        setCategories(snap.docs.map((d) => fromDoc(d.id, d.data())));
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, []);

  const takenSlugs = useMemo(() => categories.map((c) => c.slug), [categories]);

  function openCreate() {
    setFormError("");
    const maxPriority = categories.reduce((m, c) => Math.max(m, c.priority), 0);
    setForm({ ...BLANK_FORM, priority: maxPriority + 10 });
  }

  function openEdit(cat: Category) {
    setFormError("");
    setForm({
      id: cat.id,
      slug: cat.slug,
      name: cat.name,
      description: cat.description ?? EMPTY_LOCALIZED,
      imageUrl: cat.imageUrl,
      purchaseMode: cat.purchaseMode,
      isActive: cat.isActive,
      isBulky: cat.isBulky,
      priority: cat.priority,
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;

    if (!form.name.ka.trim()) {
      setFormError("ქართული დასახელება სავალდებულოა");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      const payload = {
        name: form.name,
        description: form.description,
        imageUrl: form.imageUrl,
        purchaseMode: form.purchaseMode,
        isActive: form.isActive,
        isBulky: form.isBulky,
        priority: form.priority,
      };

      if (form.id) {
        // slug არ იცვლება — URL-ები და ინდექსირებული ბმულები რომ არ გატყდეს
        await updateDoc(doc(db, "categories", form.id), payload);
      } else {
        const slug = uniqueSlug(form.name.ka, takenSlugs);
        await setDoc(doc(db, "categories", slug), { ...payload, slug });
      }

      await revalidatePublicPages(getIdToken, "categories");
      setForm(null);
    } catch (err) {
      console.error(err);
      setFormError("შენახვა ვერ მოხერხდა. შეამოწმეთ ინტერნეტი და წვდომა.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(cat: Category) {
    setBusyId(cat.id);
    try {
      await updateDoc(doc(db, "categories", cat.id), { isActive: !cat.isActive });
      await revalidatePublicPages(getIdToken, "categories");
    } finally {
      setBusyId(null);
    }
  }

  /** მეზობელთან priority-ს გაცვლა — კლიენტისთვის ეს ისრებია და არა რიცხვები. */
  async function move(cat: Category, direction: -1 | 1) {
    const index = categories.findIndex((c) => c.id === cat.id);
    const neighbour = categories[index + direction];
    if (!neighbour) return;

    setBusyId(cat.id);
    try {
      await Promise.all([
        updateDoc(doc(db, "categories", cat.id), { priority: neighbour.priority }),
        updateDoc(doc(db, "categories", neighbour.id), { priority: cat.priority }),
      ]);
      await revalidatePublicPages(getIdToken, "categories");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(cat: Category) {
    // პროდუქტებიან კატეგორიას არ ვშლით — თორემ პროდუქტები "ობლად" დარჩება
    const used = await getDocs(
      query(collection(db, "products"), where("categoryId", "==", cat.id), limit(1)),
    );
    if (!used.empty) {
      alert(
        `"${cat.name.ka}" ვერ წაიშლება: მასში პროდუქტებია.\n\n` +
          "ჯერ გადაიტანეთ ან წაშალეთ პროდუქტები. თუ უბრალოდ დამალვა გინდათ, გამოიყენეთ თვალის ღილაკი.",
      );
      return;
    }

    if (!confirm(`წავშალოთ კატეგორია "${cat.name.ka}"?`)) return;

    setBusyId(cat.id);
    try {
      await deleteDoc(doc(db, "categories", cat.id));
      await revalidatePublicPages(getIdToken, "categories");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">კატეგორიები</h1>
          <p className="mt-1 text-sm text-muted">
            {categories.length} კატეგორია · რიგითობა ისრებით იცვლება
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" />
          დამატება
        </button>
      </header>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center">
          <p className="text-sm text-body">კატეგორიები ჯერ არ არის.</p>
          <p className="mt-1 text-sm text-muted">
            გაუშვით <code className="text-ink">npm run seed:categories</code> ან დაამატეთ ხელით.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {categories.map((cat, index) => (
            <li
              key={cat.id}
              className={`flex items-center gap-3 p-3 ${cat.isActive ? "" : "opacity-55"}`}
            >
              <div className="flex flex-col">
                <button
                  onClick={() => move(cat, -1)}
                  disabled={index === 0 || busyId === cat.id}
                  className="rounded-sm p-0.5 text-muted transition-colors hover:bg-surface-alt hover:text-ink disabled:opacity-30"
                  aria-label="ზემოთ"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => move(cat, 1)}
                  disabled={index === categories.length - 1 || busyId === cat.id}
                  className="rounded-sm p-0.5 text-muted transition-colors hover:bg-surface-alt hover:text-ink disabled:opacity-30"
                  aria-label="ქვემოთ"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-sm border border-border bg-surface-alt">
                {cat.imageUrl ? (
                  <Image
                    src={cat.imageUrl}
                    alt=""
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                ) : (
                  <ImageOff className="absolute inset-0 m-auto h-4 w-4 text-muted" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium text-ink">{cat.name.ka}</p>
                  {/*
                    ⚠ ნიშნული მხოლოდ „ონლაინ ყიდვაზე" ჩნდება და არა ორივეზე:
                    `quote` ნაგულისხმევია და ყველა კატეგორიაზე გამეორებული
                    ნიშნული სიას ხმაურით ავსებდა. თვალს სწორედ ის უნდა
                    მოხვდეს, რაც განსხვავებულია — და სწორედ ისაა, რაც ფულს
                    ეხება.
                  */}
                  {cat.purchaseMode === "cart" && (
                    <span className="flex shrink-0 items-center gap-1 rounded bg-success-soft px-1.5 py-0.5 text-xs font-medium text-success">
                      <ShoppingCart className="h-3 w-3" />
                      ონლაინ ყიდვა
                    </span>
                  )}

                  {/* იგივე წესი: ნიშნული მხოლოდ განსხვავებულზე — მსხვილგაბარიტიანი გამონაკლისია */}
                  {cat.isBulky && (
                    <span className="flex shrink-0 items-center gap-1 rounded bg-surface-alt px-1.5 py-0.5 text-xs font-medium text-body">
                      <Truck className="h-3 w-3" />
                      მსხვილგაბარიტიანი
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-muted">/{cat.slug}</p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => toggleActive(cat)}
                  disabled={busyId === cat.id}
                  className="rounded-sm p-2 text-muted transition-colors hover:bg-surface-alt hover:text-ink"
                  aria-label={cat.isActive ? "დამალვა" : "გამოჩენა"}
                  title={cat.isActive ? "დამალვა საიტზე" : "საიტზე გამოჩენა"}
                >
                  {cat.isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => openEdit(cat)}
                  className="rounded-sm p-2 text-muted transition-colors hover:bg-surface-alt hover:text-ink"
                  aria-label="რედაქტირება"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(cat)}
                  disabled={busyId === cat.id}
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

      {form && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/50 p-4">
          <form
            onSubmit={handleSave}
            className="my-8 w-full max-w-lg space-y-5 rounded-lg border border-border bg-surface p-6 shadow-modal"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink">
                {form.id ? "კატეგორიის რედაქტირება" : "ახალი კატეგორია"}
              </h2>
              <button
                type="button"
                onClick={() => setForm(null)}
                className="text-muted transition-colors hover:text-ink"
                aria-label="დახურვა"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <LocalizedField
              label="დასახელება"
              required
              value={form.name}
              onChange={(name) => setForm({ ...form, name })}
              placeholder="მაგ. სარეცხი მანქანები"
            />

            <LocalizedField
              label="აღწერა (SEO ტექსტი კატეგორიის გვერდზე)"
              multiline
              value={form.description}
              onChange={(description) => setForm({ ...form, description })}
            />

            <ImageUploader
              label="კატეგორიის სურათი"
              value={form.imageUrl}
              onChange={(imageUrl) => setForm({ ...form, imageUrl })}
            />

            {/*
              ⚠ არჩევანი დაბრუნდა 2026-09-17-ს, ეტაპი II-ის კალათასთან ერთად —
              ზუსტად ისე, როგორც ზემოთ მყოფ კომენტარში იყო დაპირებული.

              ⚠ ეს ერთადერთი ადგილია, საიდანაც კალათა ირთვება. სანამ ერთი
              კატეგორია მაინც არ გადავა „ონლაინ ყიდვაზე", კალათა ცარიელი
              რჩება და checkout-ს არაფერი მიაქვს: `/api/cart/validate`
              ყველა ნივთს `quote_only`-ს დაუბრუნებს.

              ⚠ ტერმინი „ეტაპი II" განზრახ აღარ წერია — კლიენტის გუნდისთვის
              ის გაუგებარი იყო. ტექსტი შედეგს აღწერს და არა ჩვენს ეტაპებს.
            */}
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-ink">ყიდვის რეჟიმი</legend>

              <div className="space-y-2">
                {(
                  [
                    {
                      value: "quote",
                      title: "შეთავაზება",
                      hint: "მომხმარებელი ავსებს ფორმას, თქვენ უკავშირდებით. ფასი შეთანხმებით.",
                    },
                    {
                      value: "cart",
                      title: "ონლაინ ყიდვა",
                      hint: "კალათა, შეკვეთის გაფორმება და გადახდა პირდაპირ საიტიდან.",
                    },
                  ] as const
                ).map((option) => (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-3 transition-colors ${
                      form.purchaseMode === option.value
                        ? "border-accent bg-accent-soft"
                        : "border-border hover:border-border-strong"
                    }`}
                  >
                    <input
                      type="radio"
                      name="purchaseMode"
                      value={option.value}
                      checked={form.purchaseMode === option.value}
                      onChange={() => setForm({ ...form, purchaseMode: option.value })}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
                    />
                    <span>
                      <span className="block text-sm font-medium text-ink">{option.title}</span>
                      <span className="mt-0.5 block text-xs text-muted">{option.hint}</span>
                    </span>
                  </label>
                ))}
              </div>

              <p className="mt-2 text-xs text-muted">
                ონლაინ ყიდვისთვის პროდუქტს ფასი უნდა ჰქონდეს. ფასის გარეშე ან
                „შეთანხმებით“ მონიშნული ნივთი კალათაში ვერ მოხვდება.
              </p>
            </fieldset>

            <label className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="h-4 w-4 accent-accent"
              />
              <span className="text-sm text-ink">საიტზე ჩანს</span>
            </label>

            {/*
              ⚠ ნიშანი კატეგორიაზეა და არა პროდუქტზე: მაცივარი ვერასოდეს
              გახდება წვრილი ტექნიკა, 19 კატეგორიის მონიშვნა კი ერთჯერადი
              სამუშაოა — 77 პროდუქტისა მუდმივი.
            */}
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={form.isBulky}
                onChange={(e) => setForm({ ...form, isBulky: e.target.checked })}
                className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
              />
              <span>
                <span className="block text-sm text-ink">მსხვილგაბარიტიანი</span>
                <span className="mt-0.5 block text-xs text-muted">
                  მაცივარი, სარეცხი მანქანა, ავეჯი, აუზი. მიწოდების ღირებულებას თბილისშიც
                  ოპერატორი ათანხმებს — საიტი ფიქსირებულ ტარიფს აღარ დაპირდება.
                </span>
              </span>
            </label>

            {form.id && (
              <p className="rounded-sm bg-surface-alt px-3 py-2 text-xs text-muted">
                მისამართი: <span className="text-body">/{form.slug}</span> — არ იცვლება, რომ
                ინდექსირებული ბმულები არ გატყდეს.
              </p>
            )}

            {formError && (
              <p className="rounded-sm bg-danger-soft px-3 py-2 text-sm text-danger">
                {formError}
              </p>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="flex flex-1 items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                შენახვა
              </button>
              <button
                type="button"
                onClick={() => setForm(null)}
                className="rounded-md border border-border px-4 py-2.5 text-sm font-medium text-body transition-colors hover:border-border-strong"
              >
                გაუქმება
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
