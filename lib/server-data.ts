import "server-only";
import { getAdminDb } from "@/lib/firebase-admin";
import { toLocalizedString } from "@/lib/i18n";
import type {
  BlogPost,
  Category,
  HomeSettings,
  Product,
  ProductSpec,
  SiteSettings,
} from "@/types";

/**
 * საჯარო გვერდების მონაცემები — სერვერზე, Admin SDK-ით.
 *
 * გვერდები ISR-ზეა (`revalidate = 300`), ანუ ეს ფუნქციები ყოველ ვიზიტზე კი არა,
 * 5 წუთში ერთხელ სრულდება; ადმინის ცვლილებაზე კი /api/admin/revalidate ასუფთავებს.
 *
 * ⚠ Timestamp-ები აქვე იშლება რიცხვად: Firestore-ის Timestamp კლასის ინსტანციაა
 * და Client Component-ში პირდაპირ ვერ გადავა.
 */

type Doc = FirebaseFirestore.QueryDocumentSnapshot | FirebaseFirestore.DocumentSnapshot;

function millis(value: unknown): number {
  if (value && typeof value === "object" && "toMillis" in value) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return typeof value === "number" ? value : 0;
}

function mapCategory(doc: Doc): Category {
  const d = doc.data() ?? {};
  return {
    id: doc.id,
    slug: typeof d.slug === "string" ? d.slug : doc.id,
    name: toLocalizedString(d.name),
    description: toLocalizedString(d.description),
    imageUrl: typeof d.imageUrl === "string" ? d.imageUrl : "",
    priority: typeof d.priority === "number" ? d.priority : 0,
    purchaseMode: d.purchaseMode === "quote" ? "quote" : "cart",
    isActive: d.isActive !== false,
  };
}

function mapProduct(doc: Doc): Product {
  const d = doc.data() ?? {};
  const specs: ProductSpec[] = Array.isArray(d.specs)
    ? d.specs.map((s: Record<string, unknown>) => ({
        key: toLocalizedString(s.key),
        value: toLocalizedString(s.value),
      }))
    : [];

  return {
    id: doc.id,
    slug: typeof d.slug === "string" ? d.slug : doc.id,
    categoryId: typeof d.categoryId === "string" ? d.categoryId : "",
    title: toLocalizedString(d.title),
    description: toLocalizedString(d.description),
    specs,
    brand: typeof d.brand === "string" ? d.brand : "",
    sku: typeof d.sku === "string" ? d.sku : "",
    images: Array.isArray(d.images) ? d.images.filter((i) => typeof i === "string") : [],
    price: typeof d.price === "number" ? d.price : null,
    oldPrice: typeof d.oldPrice === "number" ? d.oldPrice : null,
    isNegotiable: Boolean(d.isNegotiable),
    inStock: d.inStock !== false,
    isActive: d.isActive !== false,
    youtubeUrl: typeof d.youtubeUrl === "string" ? d.youtubeUrl : "",
    createdAt: millis(d.createdAt),
    updatedAt: millis(d.updatedAt),
  };
}

/** ხილული კატეგორიები, რიგითობით. */
export async function getCategories(): Promise<Category[]> {
  const snap = await getAdminDb().collection("categories").orderBy("priority").get();
  return snap.docs.map(mapCategory).filter((c) => c.isActive);
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const doc = await getAdminDb().collection("categories").doc(slug).get();
  if (!doc.exists) return null;
  const category = mapCategory(doc);
  return category.isActive ? category : null;
}

type ProductQuery = {
  categoryId?: string;
  limit?: number;
};

export async function getProducts({ categoryId, limit }: ProductQuery = {}): Promise<Product[]> {
  let ref = getAdminDb().collection("products").where("isActive", "==", true);
  if (categoryId) ref = ref.where("categoryId", "==", categoryId);

  /*
    სორტირება მეხსიერებაში ხდება და არა orderBy-ით: `where` + `orderBy` სხვა
    ველზე Firestore-ში კომპოზიტურ ინდექსს მოითხოვს, კატალოგი კი 400 პროდუქტია —
    ეს მოცულობა ინდექსის მართვას არ ღირს.
  */
  const snap = await ref.get();
  const products = snap.docs.map(mapProduct).sort((a, b) => b.createdAt - a.createdAt);

  return limit ? products.slice(0, limit) : products;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const doc = await getAdminDb().collection("products").doc(slug).get();
  if (!doc.exists) return null;
  const product = mapProduct(doc);
  return product.isActive ? product : null;
}

const DEFAULT_SETTINGS: SiteSettings = {
  phonePrimary: "",
  phoneWhatsapp: "",
  phoneViber: "",
  email: "",
  address: { ka: "", en: "", ru: "" },
  workingHours: { ka: "", en: "", ru: "" },
  footerDescription: { ka: "", en: "", ru: "" },
  facebook: "",
  instagram: "",
  tiktok: "",
  youtube: "",
};

/**
 * §10.9: ტელეფონი/ელფოსტა/მისამართი მხოლოდ აქედან.
 * თუ დოკუმენტი ჯერ არ არსებობს, ცარიელ მნიშვნელობებს ვაბრუნებთ და UI მალავს
 * შესაბამის ბლოკს — და არა "undefined"-ს ფუთერში.
 */
export async function getSiteSettings(): Promise<SiteSettings> {
  const doc = await getAdminDb().collection("settings").doc("general").get();
  if (!doc.exists) return DEFAULT_SETTINGS;
  const d = doc.data() ?? {};

  return {
    phonePrimary: typeof d.phonePrimary === "string" ? d.phonePrimary : "",
    phoneWhatsapp: typeof d.phoneWhatsapp === "string" ? d.phoneWhatsapp : "",
    phoneViber: typeof d.phoneViber === "string" ? d.phoneViber : "",
    email: typeof d.email === "string" ? d.email : "",
    address: toLocalizedString(d.address),
    workingHours: toLocalizedString(d.workingHours),
    footerDescription: toLocalizedString(d.footerDescription),
    facebook: typeof d.facebook === "string" ? d.facebook : "",
    instagram: typeof d.instagram === "string" ? d.instagram : "",
    tiktok: typeof d.tiktok === "string" ? d.tiktok : "",
    youtube: typeof d.youtube === "string" ? d.youtube : "",
  };
}

const DEFAULT_HOME: HomeSettings = {
  heroTitle: { ka: "", en: "", ru: "" },
  heroSubtitle: { ka: "", en: "", ru: "" },
  heroCtaLabel: { ka: "", en: "", ru: "" },
  heroCtaHref: "/catalog",
  heroImageUrl: "",
  heroSlides: [],
  featuredProductIds: [],
};

export async function getHomeSettings(): Promise<HomeSettings> {
  const doc = await getAdminDb().collection("settings").doc("home").get();
  if (!doc.exists) return DEFAULT_HOME;
  const d = doc.data() ?? {};

  return {
    heroTitle: toLocalizedString(d.heroTitle),
    heroSubtitle: toLocalizedString(d.heroSubtitle),
    heroCtaLabel: toLocalizedString(d.heroCtaLabel),
    heroCtaHref: typeof d.heroCtaHref === "string" ? d.heroCtaHref : "/catalog",
    heroImageUrl: typeof d.heroImageUrl === "string" ? d.heroImageUrl : "",
    heroSlides: Array.isArray(d.heroSlides)
      ? d.heroSlides.filter((i) => typeof i === "string")
      : [],
    featuredProductIds: Array.isArray(d.featuredProductIds)
      ? d.featuredProductIds.filter((i) => typeof i === "string")
      : [],
  };
}

/** გამორჩეული პროდუქტები; თუ ხელით არჩეული არ არის — უახლესები. */
export async function getFeaturedProducts(count = 10): Promise<Product[]> {
  const home = await getHomeSettings();

  if (home.featuredProductIds.length > 0) {
    const db = getAdminDb();
    const docs = await db.getAll(
      ...home.featuredProductIds.slice(0, count).map((id) => db.collection("products").doc(id)),
    );
    const picked = docs.filter((d) => d.exists).map(mapProduct).filter((p) => p.isActive);
    if (picked.length > 0) return picked;
  }

  return getProducts({ limit: count });
}

export async function getBlogPosts(limit?: number): Promise<BlogPost[]> {
  const snap = await getAdminDb().collection("blog").where("isPublished", "==", true).get();
  const posts = snap.docs
    .map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        slug: typeof d.slug === "string" ? d.slug : doc.id,
        title: toLocalizedString(d.title),
        excerpt: toLocalizedString(d.excerpt),
        body: toLocalizedString(d.body),
        coverImage: typeof d.coverImage === "string" ? d.coverImage : "",
        isPublished: true,
        publishedAt: millis(d.publishedAt),
      };
    })
    .sort((a, b) => b.publishedAt - a.publishedAt);

  return limit ? posts.slice(0, limit) : posts;
}
