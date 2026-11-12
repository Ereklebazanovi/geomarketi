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
  /**
   * მსხვილგაბარიტიანი — მიწოდება ინდივიდუალურად თანხმდება.
   *
   * ⚠ **ნიშანი კატეგორიაზეა და არა პროდუქტზე**, ზუსტად ისე, როგორც
   * `purchaseMode`: 19 კატეგორიის მონიშვნა ერთჯერადი სამუშაოა, 77
   * პროდუქტის კი — მუდმივი. მაცივარი და სარეცხი მანქანა ვერასოდეს
   * გახდება „წვრილი ტექნიკა".
   *
   * ⚠ რას ცვლის: `lib/delivery.ts` ასეთ კალათას **თბილისშიც**
   * „დასაზუსტებელს" აძლევს. ჩვენივე გამოქვეყნებული პირობაა
   * (`content/legal.ts` §1) და მანამდე კოდში არ არსებობდა — 70-კგ
   * მაცივარიც 5-ლარიან ტარიფში ხვდებოდა და სხვაობა მაღაზიას რჩებოდა.
   */
  isBulky: boolean;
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

/**
 * `quote` — „მოითხოვე შეთავაზება“; `installment` — განვადების განაცხადი
 * ლიბერთის/სვის კაპიტალის ლოგოდან. ძველ ჩანაწერებს ველი არ აქვთ = `quote`.
 */
export type LeadKind = "quote" | "installment";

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
  kind?: LeadKind;
  /** განვადება: კომპანია (`content/installment-banks.ts` → id) */
  bankId?: string;
  /** განვადება: პირადი ნომერი ინვოისისთვის */
  personalId?: string;
  /** განვადება: ფასი განაცხადის მომენტში */
  price?: number | null;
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
  /**
   * ფეისბუქ გვერდი, რომლის Messenger-შიც განვადების განაცხადი იგზავნება.
   * ID, სახელი ან ბმული (`lib/messenger.ts` ამოიცნობს). ცარიელზე
   * განაცხადი მხოლოდ პანელსა და ელფოსტაზე მიდის.
   */
  messengerPage: string;
  /**
   * განვადების განაცხადი ელფოსტაზეც მოვიდეს თუ არა. პანელში ყოველთვის
   * იწერება. ⚠ ველის არქონა = ჩართულია: გამორთვა მხოლოდ განზრახ ხდება
   * (მაგ. ტესტირებისას, რომ ზურაბს ყალბი განაცხადი არ მისვლოდა).
   */
  installmentEmail: boolean;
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

// ═════════════════════════════════════════════════════════════
// ეტაპი II — კალათა, შეკვეთები, გადახდები
//
// ⚠ ფული ამ ფაილში ყველგან ლარია, ათწილადებით — ზუსტად ისე, როგორც
// `Product.price`. თეთრად გადაყვანა მხოლოდ ერთ ადგილას ხდება: პროვაიდერის
// მოდულში, ბანკისთვის მოთხოვნის აწყობისას (კრედო თეთრს ითხოვს). თუ თეთრი
// ამ ფაილში გაჩნდა, ორი ერთეული ერთმანეთში აირევა და შეცდომა ფულადი
// იქნება — ერთი კონვერტაცია საზღვარზე გაცილებით იაფია.
// ═════════════════════════════════════════════════════════════

/**
 * მიწოდების რეგიონი — თავისუფალი ტექსტი განზრახ არ არის.
 *
 * ⚠ `Order.delivery.region` ცალკე ველად და ფიქსირებული სიით არსებობს
 * ანალიტიკის გამო: ეტაპი II გაყიდვებს რეგიონების ჭრილში აჩვენებს. თუ
 * რეგიონი ხელით აიკრიფა („თბილისი", „Tbilisi", „თბილისი "), ეს სტატისტიკა
 * შეუძლებელი ხდება და ისტორიული მონაცემი სამუდამოდ იკარგება — შეკვეთა
 * უკან ვეღარ გასწორდება.
 *
 * ლოკალიზებული დასახელებები აქ არ დევს: ისინი UI-სია და `content/`-ში
 * ჩნდება. აქ მხოლოდ იდენტიფიკატორია, რომელიც ბაზაში იწერება.
 */
export type RegionId =
  | "tbilisi"
  | "adjara"
  | "guria"
  | "imereti"
  | "kakheti"
  | "kvemo-kartli"
  | "mtskheta-mtianeti"
  | "racha-lechkhumi"
  | "samegrelo-zemo-svaneti"
  | "samtskhe-javakheti"
  | "shida-kartli";

export const REGION_IDS: readonly RegionId[] = [
  "tbilisi",
  "adjara",
  "guria",
  "imereti",
  "kakheti",
  "kvemo-kartli",
  "mtskheta-mtianeti",
  "racha-lechkhumi",
  "samegrelo-zemo-svaneti",
  "samtskhe-javakheti",
  "shida-kartli",
] as const;

// ─────────────────────────────────────────────────────────────
// კალათა
// ─────────────────────────────────────────────────────────────

/**
 * კალათის ხაზი ისე, როგორც ბრაუზერში ინახება.
 *
 * ⚠ ფასი და დასახელება აქ განზრახ არ არის. ორი მიზეზი:
 * 1. localStorage მომხმარებლის ხელშია — შენახული ფასი არაფერს ნიშნავს,
 *    ჯამს ისედაც სერვერი ითვლის;
 * 2. გუშინ ჩადებული ნივთის ფასი დღეს შეიძლება შეცვლილი იყოს. თუ ფასს
 *    ვინახავდით, კალათა ერთ ციფრს აჩვენებდა და checkout-ზე სხვას — ეს
 *    ყველაზე სწრაფი გზაა ნდობის დასაკარგად.
 *
 * ხილული მონაცემი ყოველთვის `POST /api/cart/validate`-იდან მოდის.
 */
export type CartLine = {
  productId: string;
  qty: number;
};

/**
 * ზღვრები თავდაცვისთვის, არა ბიზნესისთვის.
 *
 * ⚠ ორივე მხარე *ერთსა და იმავე* რიცხვს იყენებს: ბრაუზერი ჩაწერამდე,
 * სერვერი კი მიღებისას. localStorage ხელით რედაქტირებადია — ზღვრის გარეშე
 * იქ ათასი ხაზის ჩაწერა შეიძლება და ეს პირდაპირ ჩვენივე Firestore-ის
 * წაკითხვებზე წავიდოდა. რეალურ ზღვარს (მარაგი) სერვერი ადგენს.
 */
export const MAX_CART_QTY = 99;
export const MAX_CART_LINES = 50;

/**
 * `POST /api/cart/validate`-ის შესატანი ხაზი.
 *
 * ⚠ `expectedUnitPrice` localStorage-ში **არ ინახება** და `CartLine`-ის
 * ნაწილი არ არის. ის იმ ფასს ასახავს, რომელიც მომხმარებელს ბოლო
 * ვალიდაციისას *ეკრანზე* ეწერა, და მხოლოდ ერთი კითხვისთვის არსებობს:
 * შეიცვალა თუ არა ფასი მას შემდეგ, რაც მან ნახა. სწორედ ეს იძლევა
 * `price_changed`-ს — შენახული ფასის გარეშე მისი დადგენა შეუძლებელია.
 */
export type CartValidationInput = {
  productId: string;
  qty: number;
  expectedUnitPrice?: number;
};

/**
 * რატომ არ არის ხაზი ისე, როგორც მომხმარებელს ეგონა.
 * UI-მ ყოველი მათგანი ცალკე უნდა ახსნას — „რაღაც შეიცვალა" საკმარისი არაა.
 */
export type CartIssue =
  | "not_found" // პროდუქტი წაიშალა
  | "inactive" // დამალულია
  | "quote_only" // კატეგორია `quote` რეჟიმშია, კალათაში არ ეკუთვნის
  | "out_of_stock" // მარაგი ამოიწურა
  | "qty_reduced" // მოთხოვნილზე ნაკლები დარჩა
  | "price_changed"; // ფასი შეიცვალა კალათაში ჩადების შემდეგ

/** კალათის ხაზი სერვერის გადამოწმების შემდეგ — UI მხოლოდ ამას ხატავს. */
export type CartLineView = {
  productId: string;
  slug: string;
  title: LocalizedString;
  imageUrl: string;
  unitPrice: number;
  qty: number;
  lineTotal: number;
  /** რამდენის აღება შეიძლება; `null` — მარაგი ამ პროდუქტზე არ ითვლება */
  maxQty: number | null;
  categoryId: string;
  issues: CartIssue[];
};

/**
 * `POST /api/cart/validate`-ის პასუხი — კალათის ერთადერთი ჭეშმარიტება.
 *
 * ⚠ მიწოდების საფასური აქ არ არის: ის რეგიონზეა დამოკიდებული, რეგიონს კი
 * კალათის გვერდზე ჯერ არავინ ირჩევს. ჯამი checkout-ზე იკვრება.
 */
export type CartValidation = {
  lines: CartLineView[];
  /** სრულად ამოვარდნილი ხაზები — UI-მ უნდა თქვას, რომელი და რატომ */
  removed: { productId: string; issue: CartIssue }[];
  subtotal: number;
  /**
   * კალათაში მსხვილგაბარიტიანი ნივთი მაინც არის (`Category.isBulky`).
   *
   * ⚠ ჯამური ნიშანია და არა ხაზისეული, რადგან მიწოდება მთელ შეკვეთაზე
   * ერთია: ერთი მაცივარიც საკმარისია, რომ ფასი ოპერატორმა დაადასტუროს.
   *
   * ⚠ სერვერიდან მოდის და ბრაუზერში არ ითვლება — `isBulky` კატეგორიის
   * დოკუმენტშია, კალათა კი მხოლოდ `productId`-ს ინახავს.
   */
  hasBulky: boolean;
};

/**
 * საბოლოო ჯამი checkout-ზე, რეგიონის არჩევის შემდეგ.
 *
 * ⚠ `deliveryFeePending` არ ნიშნავს „ჯერ არ ვიცით". ეს ჩვენი გამოქვეყნებული
 * პირობაა (`content/legal.ts` → მიწოდება): თბილისის მიღმა, მსხვილგაბარიტიან
 * ტექნიკასა და სპეციალურ კონსტრუქციებზე ღირებულებას ოპერატორი შეკვეთის
 * დადასტურებამდე ათანხმებს. ასეთ შემთხვევაში `deliveryFee: 0` და ეკრანზე
 * ცხადად უნდა ეწეროს, რომ თანხა ცალკე დაზუსტდება — თორემ დავარღვევთ
 * საკუთარ დაპირებას: „წინასწარ შეუთანხმებელი გადასახადი არ დაგერიცხებათ".
 */
export type CheckoutQuote = {
  subtotal: number;
  deliveryFee: number;
  deliveryFeePending: boolean;
  total: number;
};

// ─────────────────────────────────────────────────────────────
// გადახდა
// ─────────────────────────────────────────────────────────────

/**
 * გადახდის მეთოდი — ბიზნესის ენა. ბუღალტერია და ანალიტიკა ამ ჭრილში
 * ითვლის: „რამდენი წავიდა განვადებით".
 */
export type PaymentMethod = "card" | "cash_on_delivery" | "installment";

/**
 * კონკრეტული პროვაიდერი — ინტეგრაციის ენა.
 *
 * ⚠ მეთოდი და პროვაიდერი განზრახ ორი ველია და არა ერთი შერწყმული სტრიქონი
 * („credo_installment"). შერწყმა ორივე მხარეს აფუჭებს: ანალიტიკას
 * პრეფიქსებზე ფილტრაციას აიძულებს, ინტეგრაციას კი — სტრიქონის დაპარსვას.
 * BOG-ის დამატება ამ სქემით ერთი მნიშვნელობის დამატებაა.
 *
 * `invoice` — ინვოისური განვადება, სადაც API არ არსებობს და დოკუმენტს
 * მენეჯერი ხელით ამუშავებს.
 */
export type PaymentProviderId = "credo" | "bog" | "tbc" | "invoice";

/**
 * გადახდის ნორმალიზებული მდგომარეობა — ყველა პროვაიდერი ამაში ითარგმნება.
 * პროვაიდერის საკუთარი კოდი ცალკე ველში რჩება (`OrderPayment.providerStatus`).
 *
 * ⚠ `committed` და `settled` განზრახ ორი სხვადასხვა მდგომარეობაა.
 * განვადებაში ფული მაღაზიას საქონლის გაგზავნის *შემდეგ* ჩაერიცხება
 * (კრედო: ხელმოწერა → ვგზავნით → ჩარიცხვა). თუ გაგზავნას ფულის ჩარიცხვას
 * დავაცდიდით, არც ერთი განვადება არ დასრულდებოდა — ორივე მხარე მეორეს
 * დაელოდებოდა.
 */
export type PaymentStatus =
  | "pending" // მიმდინარეობს განხილვა; ჩვენგან ქმედება არ არის საჭირო
  | "action_required" // ბურთი კლიენტთანაა: იდენტიფიკაცია, ხელმოწერა, 3DS
  | "approved" // დამტკიცებულია, მაგრამ გაგზავნა ჯერ არ შეიძლება
  | "committed" // ⭐ ვალდებულება შეკრულია — საქონლის გაგზავნა უსაფრთხოა
  | "settled" // თანხა ანგარიშზეა
  | "declined" // უარი
  | "cancelled" // გაუქმდა
  | "expired" // კლიენტმა არასოდეს დაიწყო — ჩვენი წესია, არა ბანკის
  | "refunded";

/** ამ სტატუსებზე საქონლის გაგზავნა დაშვებულია. */
export const FULFILLABLE_PAYMENT_STATUSES: readonly PaymentStatus[] = [
  "committed",
  "settled",
] as const;

/**
 * საბოლოო სტატუსები — პოლინგი აქ ჩერდება.
 *
 * ⚠ ამ სიის გარეშე cron უსასრულოდ დაარტყამდა ბანკს დასრულებულ შეკვეთებზე
 * და Firestore-ის წაკითხვებსაც ტყუილად ხარჯავდა. წაკითხვების ლიმიტი ამ
 * პროექტში უკვე ერთხელ ამოიწურა და საიტი ვერ განთავსდა — იხ. docs/status.md.
 */
export const TERMINAL_PAYMENT_STATUSES: readonly PaymentStatus[] = [
  "settled",
  "declined",
  "cancelled",
  "expired",
  "refunded",
] as const;

export type PaymentEventSource = "checkout" | "poll" | "cron" | "admin";

/**
 * გადახდის ისტორიის ერთი ჩანაწერი.
 *
 * ⚠ `raw` ბანკის ნედლი პასუხია და ის ერთადერთი მტკიცებულებაა, თუ ოდესმე
 * დავა წამოიჭრა — „ჩვენ ეს მივიღეთ, ამ დროს".
 *
 * ⚠ პირადი ნომერი `raw`-შიც არ უნდა მოხვდეს: კრედოს სტატუსის პასუხი
 * `info.PersonalNumber`-ს აბრუნებს და ის ჩაწერამდე უნდა მოიჭრას.
 * იხ. `OrderCustomer`.
 */
export type PaymentEvent = {
  at: number;
  status: PaymentStatus;
  /** პროვაიდერის საკუთარი კოდი (კრედოში რიცხვია, სხვაგან შეიძლება სტრიქონი) */
  providerStatus?: string | number;
  source: PaymentEventSource;
  raw?: string;
  note?: string;
  /**
   * რამდენჯერ მოვიდა **ზუსტად ეს** პასუხი ზედიზედ. არარსებობა = ერთხელ.
   *
   * ⚠ რატომ გაჩნდა: `GM26090001`-ზე პოლინგმა 24 საათში 32 იდენტური
   * ჩანაწერი დაწერა (ყოველი `404 no data`), ისტორიის ზღვარი კი 50-ია.
   * კიდევ რვა საათი და პირველი `checkout` ჩანაწერი — ბანკის ორიგინალი
   * პასუხი, დავის ერთადერთი მტკიცებულება — ჟურნალიდან ამოვარდებოდა.
   * ანუ პოლინგი საკუთარ მტკიცებულებას ჭამდა.
   */
  repeats?: number;
  /** ბოლო გამეორების დრო; `at` ყოველთვის **პირველს** ინახავს */
  lastAt?: number;
};

/** ისტორია დოკუმენტს არ უნდა გაასქელოს — Firestore-ის ზღვარი 1 MB-ია. */
export const MAX_PAYMENT_EVENTS = 50;

/**
 * გადახდის ერთი მცდელობა.
 *
 * ⚠ რატომ მასივი და არა ერთი ველის გადაწერა: კრედო `orderCode`-ის
 * უნიკალურობას ითხოვს (განმეორება „duplicated data"-ს იძლევა), ანუ მეორე
 * მცდელობას *ახალი* კოდი სჭირდება. ძველი კოდი უნდა დარჩეს — მის მიხედვით
 * ვამოწმებთ, პირველი განაცხადი ბანკში დაეკიდა თუ არა.
 */
export type PaymentAttempt = {
  externalOrderCode: string;
  providerId: PaymentProviderId;
  /** რა თანხაზე გაიგზავნა, ლარებში */
  amount: number;
  createdAt: number;
  redirectUrl: string | null;
};

export type OrderPayment = {
  method: PaymentMethod;
  /** `cash_on_delivery`-ს პროვაიდერი არ სჭირდება */
  providerId: PaymentProviderId | null;
  status: PaymentStatus;
  /** ბოლო აქტიური კოდი ბანკის მხარეს: მხოლოდ ლათინური და ციფრები, ≤50 სიმბოლო */
  externalOrderCode: string | null;
  providerStatus: string | number | null;
  /**
   * ბანკის მხარეს დარეგისტრირებული თანხა ლარებში, სტატუსის პასუხიდან.
   *
   * ⚠ ეს **ბანკის ციფრია და არა ჩვენი**. თუ ის `subtotal`-ს არ ემთხვევა,
   * ეს იმას ნიშნავს, რომ ბანკმა სხვა თანხა დააფინანსა, ვიდრე ჩვენ
   * ვგულისხმობდით — ანუ ან payload აირია, ან შუალედში რამე შეიცვალა.
   * პანელი ასეთ შეკვეთას ცხადად აღნიშნავს.
   */
  providerAmount: number | null;
  redirectUrl: string | null;
  /**
   * მერჩანტის საკომისიო snapshot-ად (კრედო: 0.03).
   *
   * ⚠ ტარიფი ხელშეკრულებით იცვლება; თუ ბაზიდან ყოველ ჯერზე წავიკითხავდით,
   * ძველი შეკვეთების ბუღალტერია ერთ ღამეში გადაიწერებოდა.
   */
  feeRate: number;
  checkedAt: number | null;
  /** cron-ის რიგი: როდის შევამოწმოთ შემდეგ. `null` — აღარ მოწმდება */
  pollNextAt: number | null;
  attempts: PaymentAttempt[];
  events: PaymentEvent[];
};

// ─────────────────────────────────────────────────────────────
// შეკვეთა
// ─────────────────────────────────────────────────────────────

/**
 * შეკვეთის ხაზი — snapshot შეკვეთის მომენტში.
 *
 * ⚠ `unitPrice` და `lineTotal` ორივე ინახება, თუმცა ერთი მეორისგან
 * გამოითვლება. მიზეზი პრაქტიკულია: კრედოს დოკუმენტაციაში `price` არსად
 * არ არის დაზუსტებული, ერთეულის ფასია თუ ხაზის ჯამი, და სწორედ ეს
 * ორაზროვნება არის ყველაზე ძვირი შეცდომის წყარო. ცალსახა სახელები ამ
 * კითხვას ჩვენს მხარეს სამუდამოდ ხურავს.
 *
 * ⚠ `title` ლოკალიზებულია: პანელს ქართული სჭირდება, მყიდველის წერილს კი
 * მისივე ენა. ერთენოვანი snapshot ერთ-ერთს გააფუჭებდა.
 */
export type OrderItem = {
  productId: string;
  slug: string;
  sku: string;
  title: LocalizedString;
  categoryId: string;
  /**
   * კატეგორიის რეჟიმი ყიდვის მომენტში.
   *
   * ⚠ კატეგორია მოგვიანებით `quote`-ზე რომ გადავიდეს, ძველი შეკვეთა არ
   * უნდა დარჩეს ასახსნელი — „ეს როგორ იყიდა, თუ კალათაში არ ხვდებოდა".
   */
  purchaseMode: PurchaseMode;
  unitPrice: number;
  qty: number;
  lineTotal: number;
  imageUrl: string;
};

export type OrderDelivery = {
  /**
   * ⚠ `""` სრულფასოვანი მდგომარეობაა და არა ტიპის ხვრელი: checkout-ის
   * ჩამოსაშლელი სწორედ ცარიელით იწყება, ხოლო დაზიანებული ჩანაწერის
   * „თბილისად" ჩათვლა ანალიტიკის ჩუმი დამახინჯება იქნებოდა.
   *
   * ვინაიდან ტიპი აიძულებს ამ შემთხვევის დამუშავებას, ცარიელი რეგიონი
   * ცხრილში ცარიელადვე ჩანს და კითხვას სვამს — ზუსტად ისე, როგორც უნდა.
   */
  region: RegionId | "";
  city: string;
  address: string;
  comment?: string;
};

/**
 * მყიდველი. ეტაპი II-ის პირველი ტალღა guest checkout-ია — ანგარიშები არ
 * გვაქვს, ამიტომ იდენტიფიკატორი ტელეფონია.
 *
 * ⚠ პირადი ნომერი აქ განზრახ არ არის. კრედოს სტატუსის პასუხი
 * `info.PersonalNumber`-ს გვიბრუნებს, მაგრამ მისი შენახვა პერსონალურ
 * მონაცემთა დამუშავებას ნიშნავს, რომელიც შეკვეთის შესასრულებლად საერთოდ
 * არ გვჭირდება: სახელი და ნომერი საკმარისია. რაც არ ინახება, ის ვერც
 * გაჟონავს.
 */
export type OrderCustomer = {
  name: string;
  phone: string;
  email?: string;
  /** რომელ ენაზე გააფორმა — დამადასტურებელი წერილი იმავე ენაზე მიდის */
  locale: Locale;
  /**
   * წესების რედაქცია, რომელსაც დაეთანხმა (`content/legal.ts` →
   * `LEGAL_UPDATED_AT`). ზუსტად ის ლოგიკა, რაც `Lead.termsVersion`-ს აქვს:
   * ვერსია სერვერზე მოქმედი რედაქციიდან მოდის და არა ბრაუზერიდან.
   */
  termsVersion: string;
  termsAcceptedAt: number;
};

/**
 * მარაგის მდგომარეობა შეკვეთის ჭრილში.
 *
 * ⚠ ეს ველი იმიტომ არსებობს, რომ მარაგს შეკვეთის შექმნისთანავე ვჭრით —
 * ანუ მანამ, სანამ ბანკს რაიმე სცოდნია. თუ კლიენტმა გადამისამართების
 * ბმული საერთოდ არ გახსნა, ბანკის სტატუსი სამუდამოდ „no data" რჩება:
 * არც უარი, არც გაუქმება. ასეთი შეკვეთა მარაგს უვადოდ დაიკავებდა და
 * ბოლო ერთეული გაყიდვიდან ჩუმად ამოვარდებოდა.
 *
 * ამიტომ რეზერვს ვადა აქვს; ვადის გასვლისას cron ათავისუფლებს.
 */
export type OrderStockState = "reserved" | "committed" | "released";

/**
 * რატომ დაბრუნდა მარაგი.
 *
 * ⚠ სამი პირველი ავტომატიკისაა (`lib/poll-payment.ts`), `admin` კი
 * ერთადერთია, რომელსაც ადამიანი წერს (`lib/change-order-status.ts`).
 * განსხვავება ინვენტარიზაციაზე მნიშვნელოვანია: „ბანკმა უარი თქვა" და
 * „მენეჯერმა გააუქმა" სულ სხვადასხვა პრობლემაა და სხვადასხვა პასუხს ითხოვს.
 */
export type StockReleaseReason = "expired" | "declined" | "cancelled" | "admin";

export type OrderStock = {
  state: OrderStockState;
  /** როდემდე უჭირავს რეზერვს; `null` — `committed` ან `released` */
  reservedUntil: number | null;
  changedAt: number;
  releaseReason?: StockReleaseReason;
};

/**
 * შეკვეთის სასიცოცხლო ციკლი. გადასვლა მხოლოდ წინ — უკან დაბრუნება
 * ისტორიას ცრუობს და ანალიტიკას აფუჭებს.
 *
 * `abandoned` — კლიენტმა გადახდა არასოდეს დაიწყო და რეზერვს ვადა გაუვიდა.
 * `cancelled`-ისგან იმით განსხვავდება, რომ აქ არავის არაფერი გაუუქმებია.
 */
export type OrderStatus =
  | "new"
  | "confirmed"
  | "shipped"
  | "completed"
  | "cancelled"
  | "abandoned";

/**
 * მდგომარეობის ხელით შეცვლის ერთი ჩანაწერი.
 *
 * ⚠ რატომ ცალკე მასივი და არა `payment.events`: იქ **ბანკის** პასუხები
 * იწერება და მათ `source` აქვთ და არა ავტორი. აქ პასუხისმგებელი
 * კონკრეტული ადამიანია — „ვინ გააუქმა 2 400-ლარიანი შეკვეთა" კითხვას
 * პასუხი მხოლოდ მაშინ აქვს, თუ uid ჩაწერილია.
 *
 * ⚠ ავტომატური გადასვლები (`cancelled`/`abandoned` პოლინგიდან) აქ
 * **არ** იწერება — ისინი `payment.events`-შია `source: "cron"`-ით.
 * ორივეგან წერა ერთსა და იმავე ფაქტს ორ მტკიცებულებად აქცევდა.
 */
export type OrderStatusEvent = {
  at: number;
  from: OrderStatus;
  to: OrderStatus;
  /** ადმინის uid — `verifyAdmin`-ის დაბრუნებული მნიშვნელობა */
  by: string;
};

/** ისტორია დოკუმენტს არ უნდა გაასქელოს — Firestore-ის ზღვარი 1 MB-ია. */
export const MAX_ORDER_STATUS_EVENTS = 50;

/**
 * „ვნახე და მოვაგვარე" — შეუსაბამობის ხელით დახურვა.
 *
 * ⚠ რატომ ინახება გადახდის სტატუსიც და არა მხოლოდ დრო: დათანხმება
 * **კონკრეტულ ფაქტს** ეხება და არა შეკვეთას სამუდამოდ. თუ მენეჯერმა
 * `committed`-ზე დახურა (დარეკა ბანკში, შეათანხმა გაუქმება), თანხა კი
 * მაინც ჩაირიცხა (`settled`), ეს **ახალი ფაქტია** და ბანერი უნდა
 * დაბრუნდეს. ერთი „დახურულია" დროშა ამ განსხვავებას დაფარავდა და
 * ჩარიცხული ფული ჩუმად დარჩებოდა.
 */
export type PaymentConflictAck = {
  at: number;
  /** ადმინის uid */
  by: string;
  /** რომელ გადახდის სტატუსზე დაიხურა */
  paymentStatus: PaymentStatus;
};

/**
 * შეკვეთის ხელით რედაქტირებადი ველი.
 *
 * ⚠ სია განზრახ მოკლეა და ივიწროვებს იმას, რაც პანელიდან საერთოდ
 * შეიძლება შეიცვალოს. `subtotal`, `items` და `customer` აქ **არასოდეს**
 * უნდა გაჩნდეს: პირველი ბანკშია დარეგისტრირებული და შეცვლადი აღარ არის,
 * დანარჩენი ორი კი იმ შეთანხმების შინაარსია, რომელსაც მყიდველი დაეთანხმა.
 */
export type OrderEditField = "deliveryFee" | "adminNote";

/**
 * ხელით ცვლილების ერთი ჩანაწერი.
 *
 * ⚠ მნიშვნელობები ტექსტად ინახება და იჭრება: შენიშვნა ათასსიმბოლოიანი
 * შეიძლება იყოს და ჟურნალი დოკუმენტს გაასქელებდა. აუდიტს სრული ტექსტი
 * არ სჭირდება — სჭირდება ის, რომ **ვინ, როდის და დაახლოებით რა** შეცვალა.
 */
export type OrderEdit = {
  at: number;
  /** ადმინის uid */
  by: string;
  field: OrderEditField;
  from: string;
  to: string;
};

export const MAX_ORDER_EDITS = 30;

/** ერთი მნიშვნელობის სიგრძე ჟურნალში. */
export const MAX_EDIT_VALUE = 120;

export const MAX_ADMIN_NOTE = 1000;

/**
 * მიწოდების ზედა ზღვარი პანელში.
 *
 * ⚠ ეს **ბიზნესწესი არ არის** — ეს აკრეფის შეცდომისგან დაცვაა. მძიმის
 * არასწორად დასმა (`2000` ნაცვლად `20`-ისა) შეკვეთის ჯამს ათჯერ
 * გაზრდიდა და მყიდველი ამას თავის გვერდზე დაინახავდა. რეალური
 * მიწოდება საქართველოში ამ ციფრს ვერასოდეს მიაღწევს.
 */
export const MAX_DELIVERY_FEE = 1000;

export type Order = {
  id: string;
  /** ადამიანისთვის წასაკითხი ნომერი პანელსა და წერილში, მაგ. "GM26090042" */
  orderNumber: string;
  /**
   * საჯარო გვერდის გასაღები: `/[locale]/orders/[publicToken]`.
   *
   * ⚠ კრიპტოგრაფიულად შემთხვევითი უნდა იყოს და არა `orderNumber`-იდან
   * გამოთვლილი. Firestore-ის წესებით `orders` ვიზიტორისთვის დახურულია,
   * ანუ ეს ტოკენი ერთადერთი ბარიერია — გამოცნობადი ნომერი ყველა შეკვეთას
   * გააღებდა.
   */
  publicToken: string;
  /**
   * ორჯერ დაწკაპუნებისგან დაცვა: იმავე გასაღებით მეორე მოთხოვნა არსებულ
   * შეკვეთას აბრუნებს და მარაგს მეორედ არ ჭრის.
   */
  idempotencyKey: string;
  items: OrderItem[];
  customer: OrderCustomer;
  delivery: OrderDelivery;
  payment: OrderPayment;
  stock: OrderStock;
  orderStatus: OrderStatus;
  /**
   * მდგომარეობის ხელით ცვლილებების ჟურნალი.
   *
   * ⚠ არასავალდებულოა: არსებულ შეკვეთებს ეს ველი არ აქვთ და მიგრაცია
   * არ სჭირდებათ. ცარიელი ისტორია ნიშნავს, რომ ხელით არავის არაფერი
   * შეუცვლია — და არა იმას, რომ ჩანაწერი დაიკარგა.
   */
  statusHistory?: OrderStatusEvent[];
  /**
   * შეუსაბამობის ხელით დახურვა — „ფული შემოვიდა, შეკვეთა კი დახურულია".
   *
   * ⚠ არასავალდებულოა: მისი არარსებობა ნიშნავს, რომ ბანერი ჯერ არავის
   * დაუხურავს — და არა იმას, რომ შეუსაბამობა არ არსებობს.
   */
  conflictAck?: PaymentConflictAck;
  /** ხელით რედაქტირების ჟურნალი — ვინ, როდის, რა */
  edits?: OrderEdit[];
  subtotal: number;
  deliveryFee: number;
  /** იხ. `CheckoutQuote` — ოპერატორი დააზუსტებს, ჯამში ჯერ არ არის */
  deliveryFeePending: boolean;
  /**
   * `subtotal + deliveryFee`.
   *
   * ⚠ განვადებას ბანკს მხოლოდ `subtotal` მიაქვს: თანხა გადამისამართებამდე
   * ფიქსირდება და მისი შემდგომი შეცვლა შეუძლებელია, მიწოდების ფასი კი
   * რეგიონზე მოგვიანებით დგინდება. ანუ მიწოდება განვადებით არ ფინანსდება
   * და ეს checkout-ზევე უნდა ეწეროს.
   */
  total: number;
  adminNote?: string;
  createdAt: number;
  updatedAt: number;
};

/**
 * Firestore: `counters/orders` — ნომრის მიმდევრობა.
 *
 * ⚠ `FieldValue.increment` აქ არ გამოდგება: ახალი მნიშვნელობა
 * *ტრანზაქციის შიგნით* გვჭირდება, რომ ნომერი იმავე ჩაწერაში მოხვდეს,
 * `increment` კი შედეგს არ აბრუნებს. ამიტომ ტრანზაქციაში ჯერ იკითხება,
 * მერე იწერება.
 */
export type OrderCounter = {
  value: number;
  updatedAt: number;
};

// ─────────────────────────────────────────────────────────────
// გადახდის პარამეტრები — Firestore: settings/payments
// ─────────────────────────────────────────────────────────────

/**
 * ერთი პროვაიდერის პირობები.
 *
 * ⚠ ციფრები კოდში არ იწერება (§10.9-ის იგივე პრინციპი): ბანკი პირობებს
 * ხელშეკრულებით ცვლის და დეპლოის ლოდინი ამას არ უნდა სჭირდებოდეს.
 *
 * ⚠ `minAmount`/`maxAmount` ჩვენი მხრიდან მხოლოდ UX-ის დამცავია — რომ
 * მცირე თანხაზე ადამიანი ბანკში ტყუილად არ გაიგზავნოს. რეალური ზღვარი
 * კლიენტის დამტკიცებული საკრედიტო ლიმიტია და მას ჩვენ ვერ გავიგებთ.
 */
export type ProviderSettings = {
  enabled: boolean;
  minAmount: number;
  maxAmount: number;
  monthsFrom: number;
  monthsTo: number;
  /** მერჩანტის საკომისიო წილადად (კრედო: 0.03) */
  feeRate: number;
};

/**
 * განვადების პირობები **ვიზიტორისთვის** — `ProviderSettings`-ის ღია ნაწილი.
 *
 * ⚠ ცალკე ტიპია და არა `ProviderSettings`: `feeRate` და `enabled` შიდა
 * ინფორმაციაა და ბრაუზერში არ უნდა გავიდეს. აქ მხოლოდ ის რჩება, რაც
 * მყიდველს ეხება — ზღვრები და ვადა.
 *
 * ⚠ ორ ეკრანს სჭირდება: checkout-ს (რომელი მეთოდი ჩანს) და პროდუქტის
 * გვერდს (განვადების ბლოკი ჩნდება თუ არა ამ ფასზე). ამიტომ დგას აქ და
 * არა რომელიმე კომპონენტში.
 */
export type InstallmentTerms = {
  minAmount: number;
  maxAmount: number;
  monthsFrom: number;
  monthsTo: number;
};

export type PaymentSettings = {
  methods: Record<PaymentMethod, boolean>;
  providers: Partial<Record<PaymentProviderId, ProviderSettings>>;
  /** რამდენ საათს უჭირავს დაუდასტურებელი შეკვეთა მარაგს */
  stockReservationHours: number;
};

// ─────────────────────────────────────────────────────────────
// პროვაიდერის კონტრაქტი
//
// აქ მხოლოდ *ხელშეკრულებაა*. იმპლემენტაციები `lib/payments/<provider>/`-ში
// ცხოვრობს და სერვერულია. კონტრაქტი ამ ფაილშია, რადგან ის ორივე მხარეს
// ეკუთვნის: შეკვეთის ნაკადი მას ეყრდნობა, პროვაიდერი კი მას ასრულებს.
// ─────────────────────────────────────────────────────────────

export type CreatePaymentInput = {
  order: Order;
  /** უკვე დაგენერირებული და შეკვეთაზე მიბმული კოდი */
  externalOrderCode: string;
  /** დასაფინანსებელი თანხა ლარებში; კონვერტაცია პროვაიდერის შიგნითაა */
  amount: number;
};

export type CreatePaymentResult = {
  redirectUrl: string;
  externalOrderCode: string;
  /** ნედლი პასუხი ისტორიისთვის */
  raw: string;
};

export type ProviderStatusResult = {
  status: PaymentStatus;
  providerStatus: string | number | null;
  /**
   * თანხა **ლარებში**, როგორც ის ბანკის მხარეს დარეგისტრირდა.
   *
   * ⚠ ეს ველი კრედოს დოკუმენტაციაში არ არსებობს — ცოცხალ პასუხში
   * აღმოჩნდა (`info.Amount`, თეთრში). სწორედ მისი შედარება ჩვენს
   * `Order.subtotal`-თან იჭერს payload-ის სემანტიკის რეგრესიას
   * **საქონლის გაგზავნამდე**: თუ ვინმე ოდესმე `price`-ის გამოთვლას
   * შეცვლის, ბანკი სხვა თანხას დაარეგისტრირებდა და ეს მხოლოდ
   * ბუღალტერიაზე გამოჩნდებოდა.
   *
   * `null` — პროვაიდერმა თანხა არ დააბრუნა.
   */
  providerAmount?: number | null;
  raw: string;
};

/**
 * ახალი პროვაიდერის ჩართვა = ამ კონტრაქტის შესრულება + ერთი ჩანაწერი
 * რეესტრში. `/api/orders` და პანელის კოდი არ იცვლება — სწორედ ეს არის
 * ამ აბსტრაქციის ერთადერთი დანიშნულება.
 */
export type PaymentProvider = {
  id: PaymentProviderId;
  method: PaymentMethod;
  /** თანხა ეტევა თუ არა პროვაიდერის პირობებში */
  supports: (amount: number, settings: ProviderSettings) => boolean;
  createPayment: (input: CreatePaymentInput) => Promise<CreatePaymentResult>;
  fetchStatus: (order: Order) => Promise<ProviderStatusResult>;
};
