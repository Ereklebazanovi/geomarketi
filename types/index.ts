/**
 * Geo Marti — მონაცემთა მოდელი.
 *
 * ეტაპი I-ის ტიპები უკვე ისეა აწყობილი, რომ ეტაპი II-ზე (კალათა, შეკვეთები,
 * საწყობი, ანალიტიკა) მიგრაცია არ დაგვჭირდეს — ველები დამატებულია, არა შეცვლილი.
 *
 * ⚠ დროის ველები აქ `number`-ია (epoch ms) და არა Firestore Timestamp.
 * მიზეზი: Server Component-იდან Client Component-ში მხოლოდ plain object გადადის,
 * ხოლო Firestore-ის Timestamp კლასის ინსტანციაა. კონვერტაცია ხდება ერთ ადგილას —
 * lib/mappers.ts-ში, ბაზიდან წაკითხვისთანავე.
 */

export type Locale = "ka" | "en" | "ru";

export const LOCALES: readonly Locale[] = ["ka", "en", "ru"] as const;
export const DEFAULT_LOCALE: Locale = "ka";

/** Firestore-ში თითო ლოკალზე შენახული თარგმნადი ტექსტი. */
export type LocalizedString = {
  ka: string;
  en: string;
  ru: string;
};

/**
 * ჰიბრიდული მოდელი — კატეგორიაზე და არა პროდუქტზე.
 * "cart"  → ონლაინ ყიდვა (ეტაპი II-ზე კალათის ღილაკი)
 * "quote" → ინდივიდუალური ფასი, მხოლოდ "მოითხოვე შეთავაზება"
 */
export type PurchaseMode = "cart" | "quote";

export type Category = {
  id: string;
  slug: string; // ქართული სახელიდან გენერირებული
  name: LocalizedString;
  description?: LocalizedString; // SEO ტექსტი კატეგორიის გვერდზე
  imageUrl: string;
  priority: number; // სორტირება (ზრდადობით)
  purchaseMode: PurchaseMode;
  isActive: boolean;
};

export type ProductSpec = {
  key: LocalizedString;
  value: LocalizedString;
};

export type Product = {
  id: string;
  slug: string;
  categoryId: string;
  title: LocalizedString;
  description: LocalizedString;
  specs?: ProductSpec[];
  brand?: string; // ფილტრისთვის
  sku?: string;
  images: string[]; // Cloudinary secure_url-ები, პირველი = მთავარი
  price: number | null;
  oldPrice?: number | null; // ფასდაკლების საჩვენებლად
  isNegotiable: boolean;
  inStock: boolean; // ეტაპი I: ხელით; ეტაპი II: stockQty-დან ავტომატურად
  stockQty?: number; // ეტაპი II
  isActive: boolean; // დამალვა წაშლის გარეშე
  /** YouTube-ის ან Facebook-ის ვიდეოს ბმული; ამოცნობა lib/video-embed.ts-შია */
  videoUrl?: string;
  createdAt: number;
  updatedAt: number;
};

export type LeadStatus = "new" | "done";

/** "მოითხოვე შეთავაზება" ფორმის ჩანაწერი. */
export type Lead = {
  id: string;
  name: string;
  phone: string;
  productId: string;
  productTitle: string;
  status: LeadStatus;
  createdAt: number;
  /** წესების რომელ რედაქციას დაეთანხმა (content/legal.ts → LEGAL_UPDATED_AT) */
  termsVersion?: string;
};

export type BlogPost = {
  id: string;
  slug: string;
  title: LocalizedString;
  excerpt: LocalizedString;
  body: LocalizedString; // HTML
  coverImage: string;
  isPublished: boolean;
  publishedAt: number;
};

/**
 * საიტის გლობალური პარამეტრები — Firestore: settings/general.
 * §10.9: ელფოსტა/ტელეფონი/მისამართი UI-ში hardcoded არასოდეს.
 */
export type SiteSettings = {
  phonePrimary: string; // საერთაშორისო ფორმატი, მაგ. "+995555123456"
  phoneWhatsapp: string; // მხოლოდ ციფრები, wa.me-სთვის
  phoneViber: string;
  email: string;
  address: LocalizedString;
  workingHours: LocalizedString;
  footerDescription: LocalizedString;
  facebook: string;
  instagram: string;
  tiktok: string;
  youtube: string;
};

/** მთავარი გვერდის სარედაქციო ბლოკები — Firestore: settings/home. */
export type HomeSettings = {
  heroTitle: LocalizedString;
  heroSubtitle: LocalizedString;
  heroCtaLabel: LocalizedString;
  heroCtaHref: string;
  heroImageUrl: string;
  /** სლაიდერის ფოტოები; ცარიელი მასივი = სლაიდერის გარეშე */
  heroSlides: string[];
  featuredProductIds: string[];
};

/**
 * ნავბარის მინიშნებების მსუბუქი ინდექსი — `GET /api/search-index`.
 *
 * ⚠ ეს არ არის `Product`-ის შემოკლება მოხერხებულობისთვის. სრული სია
 * ნავიგაციისთვის ზედმეტად მძიმეა: 400 პროდუქტი აღწერებით ყოველი გვერდის
 * პასუხს გაასქელებდა. აქ მხოლოდ ის ველებია, რაც ან დამთხვევას სჭირდება
 * (დასახელება სამივე ენაზე, ბრენდი, SKU, კატეგორია), ან ჩამოშლილში ჩანს
 * (ფოტო, ფასი).
 *
 * `price: null` = ფასი შეთანხმებით. `isNegotiable` განზრახ არ გადმოდის:
 * ბარათიც ორივე შემთხვევაში ერთსა და იმავეს წერს.
 */
export type SearchIndexProduct = {
  slug: string;
  title: LocalizedString;
  categoryId: string;
  brand: string;
  sku: string;
  /** მთავარი ფოტო; ცარიელი, თუ პროდუქტს ფოტო არ აქვს */
  image: string;
  price: number | null;
};

export type SearchIndex = {
  /** კატეგორიის იდენტიფიკატორი → დასახელება. ცალკე რუკაა, რომ ერთი და
   *  იგივე სახელი 400-ჯერ არ გამეორდეს. */
  categories: Record<string, LocalizedString>;
  products: SearchIndexProduct[];
};

// ─────────────────────────────────────────────────────────────
// ეტაპი II — ახლა არ შენდება. სქემა დაფიქსირებულია, რომ ეტაპი I-ის
// ჩანაწერებმა მიგრაცია არ მოითხოვონ.
// ─────────────────────────────────────────────────────────────

export type OrderItem = {
  productId: string;
  title: string; // snapshot შეკვეთის მომენტში
  price: number; // snapshot
  qty: number;
  imageUrl: string;
};

/**
 * ⭐ region ცალკე ველია და არა თავისუფალი ტექსტი.
 * ეტაპი II-ის ანალიტიკა გაყიდვებს რეგიონების ჭრილში აჩვენებს; თუ მისამართი
 * ერთ სტრიქონად შეინახა, ეს სტატისტიკა შეუძლებელია და ისტორიული მონაცემი
 * სამუდამოდ იკარგება. checkout-ზე რეგიონი ჩამოსაშლელი სიიდან აირჩევა.
 */
export type OrderDelivery = {
  region: string;
  city: string;
  address: string;
  comment?: string;
};

export type PaymentMethod = "card" | "cash_on_delivery" | "installment";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type OrderStatus =
  | "new"
  | "confirmed"
  | "shipped"
  | "completed"
  | "cancelled";

export type Order = {
  id: string;
  orderNumber: string; // ადამიანისთვის წასაკითხი
  items: OrderItem[];
  customer: { name: string; phone: string; email?: string };
  delivery: OrderDelivery;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  subtotal: number;
  deliveryFee: number;
  total: number;
  createdAt: number;
  updatedAt: number;
};
