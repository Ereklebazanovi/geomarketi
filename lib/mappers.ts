import "server-only";
import { isLocale, toLocalizedString } from "@/lib/i18n";
import {
  DEFAULT_LOCALE,
  MAX_PAYMENT_EVENTS,
  REGION_IDS,
  type Order,
  type OrderCustomer,
  type OrderDelivery,
  type OrderItem,
  type OrderPayment,
  type OrderStatus,
  type OrderStock,
  type OrderStockState,
  type PaymentAttempt,
  type PaymentEvent,
  type PaymentEventSource,
  type PaymentMethod,
  type PaymentProviderId,
  type PaymentSettings,
  type PaymentStatus,
  type ProviderSettings,
  type PurchaseMode,
  type RegionId,
} from "@/types";

/**
 * Firestore-ის დოკუმენტი → ეტაპი II-ის ტიპები.
 *
 * ეს ფაილი `types/index.ts`-ის თავში წლის განმავლობაში ეწერა („კონვერტაცია
 * ხდება ერთ ადგილას — lib/mappers.ts-ში"), მაგრამ რეალურად არ არსებობდა:
 * mapper-ები `lib/server-data.ts`-ში inline იყო. ახლა იქმნება, რომ შეკვეთის
 * კონვერტაციამ იმავე გზა არ გაიმეოროს.
 *
 * ⚠ რატომ არის ყოველი ველი დაცულად წაკითხული და არა `doc.data() as Order`:
 * ბაზაში მონაცემი შეიძლება ძველი სქემით იყოს, ხელით შესწორებული ან
 * ნახევრად ჩაწერილი. `as` ასეთ ჩანაწერს ვალიდურად გამოაცხადებდა და
 * შეცდომა გვერდის რენდერზე ამოვარდებოდა — ანუ ყველაზე შორს იმ ადგილიდან,
 * სადაც მიზეზია. აქ ის ნაცვლად ნაგულისხმევ მნიშვნელობად იქცევა.
 *
 * ⚠ დროები `number`-ად (epoch ms) გადადის, რადგან Firestore-ის `Timestamp`
 * კლასის ინსტანციაა და Server Component-იდან Client Component-ში ვერ
 * სერიალიზდება.
 */

type Doc = FirebaseFirestore.QueryDocumentSnapshot | FirebaseFirestore.DocumentSnapshot;
type Data = Record<string, unknown>;

/**
 * Firestore-ის `Timestamp` → epoch ms.
 *
 * ⚠ ერთადერთი ასლია: `lib/server-data.ts` აქედან იმპორტავს. ადრე ორივეს
 * საკუთარი ჰქონდა და ეს ზუსტად ის სახეობის დუბლირებაა, სადაც ერთის
 * შესწორება მეორეს ჩუმად ტოვებს ძველ ქცევაზე.
 */
export function millis(value: unknown): number {
  if (value && typeof value === "object" && "toMillis" in value) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return typeof value === "number" ? value : 0;
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** დროის ველი, რომელსაც „ჯერ არ მომხდარა" მდგომარეობა აქვს. */
function millisOrNull(value: unknown): number | null {
  const ms = millis(value);
  return ms === 0 ? null : ms;
}

/** ჩამონათვალის ერთი მნიშვნელობა; უცნობზე — ნაგულისხმევი. */
function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

const ORDER_STATUSES: readonly OrderStatus[] = [
  "new",
  "confirmed",
  "shipped",
  "completed",
  "cancelled",
  "abandoned",
];

const PAYMENT_METHODS: readonly PaymentMethod[] = ["card", "cash_on_delivery", "installment"];

const PAYMENT_PROVIDER_IDS: readonly PaymentProviderId[] = ["credo", "bog", "tbc", "invoice"];

const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  "pending",
  "action_required",
  "approved",
  "committed",
  "settled",
  "declined",
  "cancelled",
  "expired",
  "refunded",
];

const PAYMENT_EVENT_SOURCES: readonly PaymentEventSource[] = ["checkout", "poll", "cron", "admin"];

const STOCK_STATES: readonly OrderStockState[] = ["reserved", "committed", "released"];

const PURCHASE_MODES: readonly PurchaseMode[] = ["cart", "quote"];

function mapItem(raw: unknown): OrderItem {
  const d = (raw ?? {}) as Data;
  const unitPrice = num(d.unitPrice);
  const qty = Math.max(1, Math.trunc(num(d.qty, 1)));

  return {
    productId: str(d.productId),
    slug: str(d.slug),
    sku: str(d.sku),
    title: toLocalizedString(d.title),
    categoryId: str(d.categoryId),
    purchaseMode: oneOf(d.purchaseMode, PURCHASE_MODES, "cart"),
    unitPrice,
    qty,
    /*
      ⚠ ჯამი ბაზიდან მოდის და ხელახლა არ ითვლება. ის შეკვეთის მომენტის
      snapshot-ია: თუ აქ `unitPrice * qty`-ს დავწერდით, ჩვენს მიერ ოდესღაც
      დაშვებული შეცდომა (ან ხელით მიცემული ფასდაკლება) ჩუმად „გასწორდებოდა"
      და დოკუმენტი აღარ დაემთხვეოდა იმას, რაც კლიენტმა გადაიხადა.
    */
    lineTotal: num(d.lineTotal, unitPrice * qty),
    imageUrl: str(d.imageUrl),
  };
}

function mapCustomer(raw: unknown): OrderCustomer {
  const d = (raw ?? {}) as Data;
  const email = str(d.email);

  return {
    name: str(d.name),
    phone: str(d.phone),
    ...(email ? { email } : {}),
    locale: isLocale(d.locale) ? d.locale : DEFAULT_LOCALE,
    termsVersion: str(d.termsVersion),
    termsAcceptedAt: millis(d.termsAcceptedAt),
  };
}

function mapDelivery(raw: unknown): OrderDelivery {
  const d = (raw ?? {}) as Data;
  const comment = str(d.comment);

  return {
    /*
      უცნობი რეგიონი „თბილისად" არ უნდა ჩაითვალოს — ეს ანალიტიკას ჩუმად
      დაამახინჯებდა. `""` ტიპშივე დაშვებული მდგომარეობაა (იხ. OrderDelivery),
      ამიტომ აქ cast არ გვჭირდება.
    */
    region: oneOf<RegionId | "">(d.region, REGION_IDS, ""),
    city: str(d.city),
    address: str(d.address),
    ...(comment ? { comment } : {}),
  };
}

function mapAttempt(raw: unknown): PaymentAttempt {
  const d = (raw ?? {}) as Data;
  return {
    externalOrderCode: str(d.externalOrderCode),
    providerId: oneOf(d.providerId, PAYMENT_PROVIDER_IDS, "credo"),
    amount: num(d.amount),
    createdAt: millis(d.createdAt),
    redirectUrl: str(d.redirectUrl) || null,
  };
}

function mapEvent(raw: unknown): PaymentEvent {
  const d = (raw ?? {}) as Data;
  const providerStatus = d.providerStatus;
  const note = str(d.note);
  const rawBody = str(d.raw);

  return {
    at: millis(d.at),
    status: oneOf(d.status, PAYMENT_STATUSES, "pending"),
    ...(typeof providerStatus === "string" || typeof providerStatus === "number"
      ? { providerStatus }
      : {}),
    source: oneOf(d.source, PAYMENT_EVENT_SOURCES, "poll"),
    ...(rawBody ? { raw: rawBody } : {}),
    ...(note ? { note } : {}),
  };
}

function mapPayment(raw: unknown): OrderPayment {
  const d = (raw ?? {}) as Data;
  const providerStatus = d.providerStatus;

  return {
    /*
      ⚠ დაზიანებულ ჩანაწერზე ყველაზე უსაფრთხო ვარაუდი ისაა, რომ ავტომატური
      გადახდა არ არსებობს: `cash_on_delivery` არავითარ ფონურ პროცესს არ
      იწვევს და მენეჯერს ხელით გადამოწმებამდე მიჰყავს. „installment"
      ნაგულისხმევად cron-ს ბანკში არარსებულ განაცხადზე დაატარებდა.
    */
    method: oneOf(d.method, PAYMENT_METHODS, "cash_on_delivery"),
    providerId:
      typeof d.providerId === "string" &&
      (PAYMENT_PROVIDER_IDS as readonly string[]).includes(d.providerId)
        ? (d.providerId as PaymentProviderId)
        : null,
    status: oneOf(d.status, PAYMENT_STATUSES, "pending"),
    externalOrderCode: str(d.externalOrderCode) || null,
    providerStatus:
      typeof providerStatus === "string" || typeof providerStatus === "number"
        ? providerStatus
        : null,
    /* ბანკის მხარეს დარეგისტრირებული თანხა; `null` — ჯერ არ შემოწმებულა */
    providerAmount: typeof d.providerAmount === "number" ? d.providerAmount : null,
    redirectUrl: str(d.redirectUrl) || null,
    feeRate: num(d.feeRate),
    checkedAt: millisOrNull(d.checkedAt),
    pollNextAt: millisOrNull(d.pollNextAt),
    attempts: Array.isArray(d.attempts) ? d.attempts.map(mapAttempt) : [],
    /*
      ისტორია ბოლოდან იჭრება: ძველი ჩანაწერი ნაკლებად საჭიროა, ბოლო
      პასუხი კი სწორედ ისაა, რაზეც გამართვა მიდის.
    */
    events: Array.isArray(d.events) ? d.events.slice(-MAX_PAYMENT_EVENTS).map(mapEvent) : [],
  };
}

function mapStock(raw: unknown): OrderStock {
  const d = (raw ?? {}) as Data;

  return {
    /*
      ⚠ ნაგულისხმევი `committed`-ია და არა `reserved`. მიზეზი: მხოლოდ
      `reserved` მდგომარეობას ასუფთავებს cron. თუ დაზიანებულ ჩანაწერს
      `reserved`-ს მივცემდით, ავტომატიკა მას ვადის გასვლისას გააუქმებდა და
      მარაგს დააბრუნებდა — შესაძლოა უკვე გაგზავნილ შეკვეთაზე. `committed`
      ავტომატურ ქმედებას არ იწვევს და გადაწყვეტილებას ადამიანს უტოვებს.
    */
    state: oneOf(d.state, STOCK_STATES, "committed"),
    reservedUntil: millisOrNull(d.reservedUntil),
    changedAt: millis(d.changedAt),
    ...(d.releaseReason === "expired" ||
    d.releaseReason === "declined" ||
    d.releaseReason === "cancelled" ||
    d.releaseReason === "admin"
      ? { releaseReason: d.releaseReason }
      : {}),
  };
}

/** Firestore: `orders/{id}` → `Order`. */
export function mapOrder(doc: Doc): Order {
  const d = (doc.data() ?? {}) as Data;
  const adminNote = str(d.adminNote);

  return {
    id: doc.id,
    orderNumber: str(d.orderNumber, doc.id),
    publicToken: str(d.publicToken),
    idempotencyKey: str(d.idempotencyKey),
    items: Array.isArray(d.items) ? d.items.map(mapItem) : [],
    customer: mapCustomer(d.customer),
    delivery: mapDelivery(d.delivery),
    payment: mapPayment(d.payment),
    stock: mapStock(d.stock),
    orderStatus: oneOf(d.orderStatus, ORDER_STATUSES, "new"),
    subtotal: num(d.subtotal),
    deliveryFee: num(d.deliveryFee),
    deliveryFeePending: d.deliveryFeePending === true,
    total: num(d.total),
    ...(adminNote ? { adminNote } : {}),
    createdAt: millis(d.createdAt),
    updatedAt: millis(d.updatedAt),
  };
}

/**
 * ერთი პროვაიდერის პირობები — Firestore: `settings/payments`.
 *
 * ⚠ ნაგულისხმევად ყველაფერი გამორთულია და ზღვრები ნულია. ეს განზრახაა:
 * სანამ პირობები ბანკთან არ დაზუსტდება და პანელში არ შეივსება, გადახდის
 * არხი ჩუმად არ უნდა ჩაირთოს. „გონივრული" ნაგულისხმევი ციფრი აქ იმას
 * ნიშნავდა, რომ შეუმოწმებელი მონაცემით ვმუშაობთ და ამას ვერავინ შეამჩნევს.
 */
function mapProviderSettings(raw: unknown): ProviderSettings {
  const d = (raw ?? {}) as Data;
  return {
    enabled: d.enabled === true,
    minAmount: num(d.minAmount),
    maxAmount: num(d.maxAmount),
    monthsFrom: num(d.monthsFrom),
    monthsTo: num(d.monthsTo),
    feeRate: num(d.feeRate),
  };
}

/** Firestore: `settings/payments` → `PaymentSettings`. */
export function mapPaymentSettings(doc: Doc): PaymentSettings {
  const d = (doc.data() ?? {}) as Data;
  const methods = (d.methods ?? {}) as Data;
  const rawProviders = (d.providers ?? {}) as Data;

  const providers: PaymentSettings["providers"] = {};
  for (const id of PAYMENT_PROVIDER_IDS) {
    if (rawProviders[id]) providers[id] = mapProviderSettings(rawProviders[id]);
  }

  return {
    methods: {
      card: methods.card === true,
      cash_on_delivery: methods.cash_on_delivery === true,
      installment: methods.installment === true,
    },
    providers,
    /*
      24 საათი მაშინ გამოიყენება, თუ პანელში ციფრი ჯერ არ შეუვსიათ.
      აქ ნულს ვერ დავტოვებთ: ნული ყველა რეზერვს მყისიერად ვადაგასულად
      აქცევდა და მარაგი შეკვეთის შექმნისთანავე გათავისუფლდებოდა.
    */
    stockReservationHours: num(d.stockReservationHours, 24),
  };
}
