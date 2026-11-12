import "server-only";
import { getAdminDb } from "@/lib/firebase-admin";
import { isValidDocId } from "@/lib/firestore-ids";
import { toLocalizedString } from "@/lib/i18n";
import { mapPaymentSettings, millis } from "@/lib/mappers";
import type {
  BlogPost,
  Category,
  HomeSettings,
  InstallmentTerms,
  Product,
  ProductSpec,
  SiteSettings,
} from "@/types";

/**
 * საჯარო გვერდების მონაცემები — სერვერზე, Admin SDK-ით.
 *
 * გვერდები ISR-ზეა (`revalidate = 1800`), ანუ ეს ფუნქციები ყოველ ვიზიტზე კი არა,
 * ნახევარ საათში ერთხელ სრულდება; ადმინის ცვლილებაზე კი /api/admin/revalidate
 * ასუფთავებს, ამიტომ გრძელი ინტერვალი კლიენტს არ აყოვნებს.
 *
 * ⚠ Timestamp-ები აქვე იშლება რიცხვად: Firestore-ის Timestamp კლასის ინსტანციაა
 * და Client Component-ში პირდაპირ ვერ გადავა.
 */

type Doc = FirebaseFirestore.QueryDocumentSnapshot | FirebaseFirestore.DocumentSnapshot;

/*
  ── წაკითხვების დამახსოვრება პროცესის დონეზე ──

  ⚠ რატომ არსებობს: `next build` ~100 გვერდს ხატავს და თითოეული ლეიაუტი
  `settings/general`-საც კითხულობს და კატეგორიების მთელ კოლექციასაც. ეს
  ერთი build-ისთვის რამდენიმე ათასი წაკითხვაა და 2026-08-19-ს Firestore-ის
  უფასო დღიური ლიმიტი სწორედ ამან ამოწურა: build ჩავარდა
  `RESOURCE_EXHAUSTED`-ით და საიტი ვერ განთავსდა.

  ვინაიდან build ერთი პროცესია (უფრო სწორად რამდენიმე worker-ი), მოდულის
  დონეზე დამახსოვრება იმავე მონაცემს ერთხელ კითხულობს და ასეულობით
  გამეორებას აქრობს.

  Next-ის `use cache` განზრახ არ გამოგვიყენებია: ის `cacheComponents: true`-ს
  ითხოვს, რაც მთელ რენდერის მოდელს ცვლის (PPR) და გაშვების წინ სახიფათოა.

  TTL მოკლეა, რომ ადმინის ცვლილება არ დაიკარგოს: ISR ისედაც `revalidate`-ს
  ელოდება, ეს კი მხოლოდ ერთი რენდერის ტალღის შიგნით ზოგავს წაკითხვებს.
*/
const MEMO_TTL_MS = 60_000;

type Entry = { value: Promise<unknown>; at: number };
const memoStore = new Map<string, Entry>();

function memo<T>(key: string, load: () => Promise<T>): Promise<T> {
  const now = Date.now();

  /*
    დიაგნოსტიკა: `GM_DEBUG_READS=1 npm run build` ბეჭდავს ორ სახეობას —
    `[call]` რამდენჯერ მოითხოვა კოდმა და `[read]` რამდენჯერ მივიდა ბაზამდე.
    სხვაობა გვიჩვენებს, დამახსოვრება მუშაობს თუ არა. ლიმიტის ამოწურვის
    შემდეგ ეს ერთადერთი გზა იყო ეფექტი გაგვეზომა და არა გვევარაუდა.
  */
  if (process.env.GM_DEBUG_READS) console.error(`[call] ${key}`);

  const hit = memoStore.get(key);
  if (hit && now - hit.at < MEMO_TTL_MS) return hit.value as Promise<T>;

  if (process.env.GM_DEBUG_READS) console.error(`[read] ${key}`);

  const value = load().catch((err) => {
    // ჩავარდნილი მოთხოვნა არ უნდა დარჩეს ქეშში, თორემ ერთი შეცდომა
    // მთელ TTL-ს გაანადგურებს
    memoStore.delete(key);
    throw err;
  });

  memoStore.set(key, { value, at: now });
  return value;
}

/* `isValidDocId` აქედან lib/firestore-ids.ts-ში გადავიდა — იმავე წესს
   კალათის ვალიდაციაც იყენებს და ორი ასლი ჩუმად დაშორდებოდა. */

/* `millis` აქედან lib/mappers.ts-ში გადავიდა — ერთი ასლი ორივე მხარისთვის. */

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
    // ველის არარსებობა ჩვეულებრივ ტექნიკას ნიშნავს — იხ. `categoryIsBulky`
    isBulky: d.isBulky === true,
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
    // youtubeUrl: ძველი სახელი, 2026-09-04-მდე შენახული ჩანაწერებისთვის
    videoUrl:
      typeof d.videoUrl === "string"
        ? d.videoUrl
        : typeof d.youtubeUrl === "string"
          ? d.youtubeUrl
          : "",
    createdAt: millis(d.createdAt),
    updatedAt: millis(d.updatedAt),
  };
}

/** ხილული კატეგორიები, რიგითობით. ლეიაუტიდან ყოველ გვერდზე იძახება. */
export async function getCategories(): Promise<Category[]> {
  return memo("categories", async () => {
    const snap = await getAdminDb().collection("categories").orderBy("priority").get();
    return snap.docs.map(mapCategory).filter((c) => c.isActive);
  });
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  if (!isValidDocId(slug)) return null;

  return memo(`category:${slug}`, async () => {
    const doc = await getAdminDb().collection("categories").doc(slug).get();
    if (!doc.exists) return null;
    const category = mapCategory(doc);
    return category.isActive ? category : null;
  });
}

type ProductQuery = {
  categoryId?: string;
  limit?: number;
};

export async function getProducts({ categoryId, limit }: ProductQuery = {}): Promise<Product[]> {
  /*
    ⚠ `limit` ქეშის გასაღებში არ შედის: ის მხოლოდ ჭრის უკვე დალაგებულ სიას.
    ერთი კატეგორია სამივე ენაზე ერთსა და იმავე მოთხოვნას აგზავნიდა, ანუ
    სამჯერ იკითხებოდა იგივე მონაცემი.
  */
  const all = await memo(`products:${categoryId ?? "all"}`, async () => {
    let ref = getAdminDb().collection("products").where("isActive", "==", true);
    if (categoryId) ref = ref.where("categoryId", "==", categoryId);

    /*
      სორტირება მეხსიერებაში ხდება და არა orderBy-ით: `where` + `orderBy` სხვა
      ველზე Firestore-ში კომპოზიტურ ინდექსს მოითხოვს, კატალოგი კი 400 პროდუქტია —
      ეს მოცულობა ინდექსის მართვას არ ღირს.
    */
    const snap = await ref.get();
    return snap.docs.map(mapProduct).sort((a, b) => b.createdAt - a.createdAt);
  });

  return limit ? all.slice(0, limit) : all;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (!isValidDocId(slug)) return null;

  return memo(`product:${slug}`, async () => {
    const doc = await getAdminDb().collection("products").doc(slug).get();
    if (!doc.exists) return null;
    const product = mapProduct(doc);
    return product.isActive ? product : null;
  });
}

const DEFAULT_SETTINGS: SiteSettings = {
  phonePrimary: "",
  phoneWhatsapp: "",
  phoneViber: "",
  messengerPage: "",
  installmentEmail: true,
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
  return memo("settings:general", loadSiteSettings);
}

/**
 * განვადების პირობები საჯარო გვერდებისთვის.
 *
 * ⚠ **fail-closed**: `null` ნიშნავს „განვადება არ ჩანს". ასე ბრუნდება
 * მაშინაც, როცა მეთოდი გამორთულია, პროვაიდერი გამორთულია, ან დოკუმენტი
 * საერთოდ ვერ წაიკითხა. საპირისპირო ქცევა პროდუქტის გვერდზე განვადებას
 * დააპირებდა, checkout კი მას ვერ შესთავაზებდა — მყიდველი მიზეზს ვერ
 * მიხვდებოდა.
 *
 * ⚠ ორივე ჩამრთველი ერთდროულად ითვლება: `methods.installment` არხია,
 * `providers.credo.enabled` კი კონკრეტული ბანკი. მხოლოდ ერთის შემოწმება
 * იმას ნიშნავდა, რომ ბანკის გათიშვის შემდეგაც გვეწერა „განვადებით".
 *
 * ⚠ წაკითხვა დამახსოვრებულია: პროდუქტის გვერდი ISR-ზეა და ეს ციფრები
 * ყოველ ვიზიტზე არ სჭირდება. პანელში შეცვლა `/api/admin/revalidate`-ით
 * ჩამოირეცხება, როგორც დანარჩენი პარამეტრები.
 */
export async function getInstallmentTerms(): Promise<InstallmentTerms | null> {
  return memo("settings:installment", async () => {
    try {
      const settings = mapPaymentSettings(
        await getAdminDb().collection("settings").doc("payments").get(),
      );

      if (!settings.methods.installment) return null;

      const credo = settings.providers.credo;
      if (!credo?.enabled) return null;

      return {
        minAmount: credo.minAmount,
        maxAmount: credo.maxAmount,
        monthsFrom: credo.monthsFrom,
        monthsTo: credo.monthsTo,
      };
    } catch (err) {
      console.error("[products] settings/payments ვერ წაიკითხა", err);
      return null;
    }
  });
}

async function loadSiteSettings(): Promise<SiteSettings> {
  const doc = await getAdminDb().collection("settings").doc("general").get();
  if (!doc.exists) return DEFAULT_SETTINGS;
  const d = doc.data() ?? {};

  return {
    phonePrimary: typeof d.phonePrimary === "string" ? d.phonePrimary : "",
    phoneWhatsapp: typeof d.phoneWhatsapp === "string" ? d.phoneWhatsapp : "",
    phoneViber: typeof d.phoneViber === "string" ? d.phoneViber : "",
    messengerPage: typeof d.messengerPage === "string" ? d.messengerPage : "",
    // ⚠ მხოლოდ აშკარა `false` თიშავს: ველის არქონა ან ცარიელი = ჩართულია
    installmentEmail: d.installmentEmail !== false,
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
  return memo("settings:home", loadHomeSettings);
}

async function loadHomeSettings(): Promise<HomeSettings> {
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

  const ids = home.featuredProductIds.slice(0, count);

  if (ids.length > 0) {
    // მთავარი გვერდი სამივე ენაზე ერთსა და იმავე დოკუმენტებს იღებდა
    const picked = await memo(`featured:${ids.join(",")}`, async () => {
      const db = getAdminDb();
      const docs = await db.getAll(...ids.map((id) => db.collection("products").doc(id)));
      return docs.filter((d) => d.exists).map(mapProduct).filter((p) => p.isActive);
    });
    if (picked.length > 0) return picked;
  }

  return getProducts({ limit: count });
}

export async function getBlogPosts(limit?: number): Promise<BlogPost[]> {
  const posts = await memo("blog:published", loadBlogPosts);
  return limit ? posts.slice(0, limit) : posts;
}

/**
 * ერთი პოსტი slug-ით.
 *
 * ⚠ გამოუქვეყნებელი პოსტი `null`-ს აბრუნებს: დოკუმენტის იდენტიფიკატორის
 * გამოცნობით დაუმთავრებელი ტექსტი საჯაროდ არ უნდა გაიხსნას.
 */
export async function getBlogPostBySlug(slug: string): Promise<BlogPost | null> {
  if (!isValidDocId(slug)) return null;

  return memo(`blog:${slug}`, async () => {
    const doc = await getAdminDb().collection("blog").doc(slug).get();
    if (!doc.exists) return null;

    const d = doc.data() ?? {};
    if (d.isPublished !== true) return null;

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
  });
}

async function loadBlogPosts(): Promise<BlogPost[]> {
  const snap = await getAdminDb().collection("blog").where("isPublished", "==", true).get();
  return snap.docs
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
}
