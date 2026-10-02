import { REGION_NAMES } from "../content/regions.ts";
import { PAYMENT_METHOD_LABEL } from "./admin-labels.ts";
import { roundGel } from "./money.ts";
import { DAY_MS, tbilisiDayKey } from "./tbilisi-time.ts";
import type { Order, PaymentMethod, RegionId } from "../types/index.ts";

/**
 * გაყიდვების ანალიტიკა — **Firestore-ის გარეშე**.
 *
 * ⚠ route (`app/api/admin/analytics/route.ts`) მხოლოდ შეკვეთებს კითხულობს;
 * ყოველი ციფრი აქ ითვლება. ასე `node --test` მას ბაზის გარეშე ამოწმებს,
 * ხოლო მონაცემის წყაროს შეცვლა (მაგ. დღიური ჯამები, როცა შეკვეთები
 * ათასობით იქნება) ეკრანსა და ამ ფაილს არ შეეხება.
 *
 * ⚠ **სამი განმარტება, რომელიც ყველა ციფრს განსაზღვრავს** — ზუსტად აქ და
 * მხოლოდ აქ. თუ ზურაბი სხვა წესს ამჯობინებს, იცვლება ეს ფაილი და მისი
 * ტესტი; ეკრანი ხელუხლებელი რჩება.
 *
 * 1. **გაყიდვა** (`isSale`): განვადება/ბარათი — ბანკმა ფული დაადასტურა
 *    (`committed`, `settled`); კურიერთან გადახდა — შეკვეთა დასრულებულია
 *    (ფული ხელშია). გაუქმებული ან მიტოვებული არასოდეს ითვლება, თუნდაც
 *    ფულს ბანკი ადასტურებდეს — ეს შეუსაბამობაა და არა გაყიდვა.
 * 2. **თანხა** — `subtotal`, საქონლის ღირებულება მიწოდების გარეშე.
 *    მიწოდებას კურიერი ცალკე იღებს; ის ბრუნვა არ არის.
 * 3. **თარიღი** — შეკვეთის გაფორმების დღე (`createdAt`), თბილისის დროით.
 */

export type Granularity = "day" | "week" | "month";

export const GRANULARITIES: readonly Granularity[] = ["day", "week", "month"];

export function isGranularity(value: unknown): value is Granularity {
  return typeof value === "string" && (GRANULARITIES as readonly string[]).includes(value);
}

/** თბილისის დროის ჩარჩო — `start` ჩათვლით, `end` გარეშე */
export type Window = { start: number; end: number };

const PAID_ONLINE = ["committed", "settled"];

export function isSale(order: Pick<Order, "orderStatus" | "payment">): boolean {
  if (order.orderStatus === "cancelled" || order.orderStatus === "abandoned") return false;
  if (order.payment.method === "cash_on_delivery") return order.orderStatus === "completed";
  return PAID_ONLINE.includes(order.payment.status);
}

/** პერიოდის სიგრძის მიხედვით — ისე, რომ გრაფიკზე ~7-30 სვეტი იყოს */
export function pickGranularity(days: number): Granularity {
  if (days <= 31) return "day";
  if (days <= 120) return "week";
  return "month";
}

// ── ჭრილები ──

/** `YYYY-MM-DD` → იმავე თარიღის შუაღამე UTC-ში; მხოლოდ კალენდრული არითმეტიკისთვის */
function keyToUtc(key: string): Date {
  return new Date(`${key}T00:00:00Z`);
}

/**
 * ჭრილის გასაღები.
 *
 * - დღე: `2026-09-27`
 * - კვირა: ორშაბათის თარიღი — `2026-09-21` (ISO კვირა ორშაბათით იწყება)
 * - თვე: `2026-09`
 */
export function bucketKey(ms: number, granularity: Granularity): string {
  const day = tbilisiDayKey(ms);
  if (granularity === "day") return day;
  if (granularity === "month") return day.slice(0, 7);

  const d = keyToUtc(day);
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - sinceMonday);
  return d.toISOString().slice(0, 10);
}

/**
 * ყველა ჭრილი ჩარჩოში, **ცარიელების ჩათვლით** — უწყვეტი ღერძი.
 *
 * ⚠ ცარიელი დღე გრაფიკიდან რომ გამოვარდეს, 1 და 5 ოქტომბერი ერთმანეთის
 * გვერდით დადგებოდა და „ზრდა" იქ გამოჩნდებოდა, სადაც სინამდვილეში
 * ოთხი დღე არაფერი გაყიდულა.
 */
export function bucketsBetween(window: Window, granularity: Granularity): string[] {
  const keys: string[] = [];
  for (let t = window.start; t < window.end; t += DAY_MS) {
    const key = bucketKey(t, granularity);
    if (keys[keys.length - 1] !== key) keys.push(key);
  }
  return keys;
}

const MONTHS = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];

/** ღერძის წარწერა: `27 სექ` · `21 სექ`-იდან (კვირა) · `სექ 2026` */
export function bucketLabel(key: string, granularity: Granularity): string {
  if (granularity === "month") {
    const [y, m] = key.split("-");
    return `${MONTHS[Number(m) - 1]} ${y}`;
  }
  const d = keyToUtc(key);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

// ── ანგარიში ──

export type Totals = {
  /** გაყიდვების თანხა, ₾ (`subtotal`-ების ჯამი) */
  revenue: number;
  /** გაყიდული შეკვეთების რაოდენობა */
  sales: number;
  /** `revenue / sales`, ან 0 */
  averageOrder: number;
  /** შემოსული შეკვეთები — ყველა, რაც პერიოდში გაფორმდა */
  incoming: number;
  /** მათგან გაუქმებული ან მიტოვებული */
  closed: number;
};

export type SeriesPoint = {
  key: string;
  label: string;
  revenue: number;
  sales: number;
  /** წინა პერიოდის იმავე რიგითი ჭრილი; `null` — ასეთი ჭრილი იქ არ არის */
  previousRevenue: number | null;
};

export type ShareRow = { revenue: number; sales: number; share: number };

export type AnalyticsReport = {
  granularity: Granularity;
  totals: { current: Totals; previous: Totals };
  series: SeriesPoint[];
  topProducts: Array<ShareRow & { productId: string; title: string; qty: number }>;
  regions: Array<ShareRow & { region: RegionId | ""; label: string }>;
  methods: Array<ShareRow & { method: PaymentMethod; label: string }>;
};

/** რამდენი პროდუქტი ჩანს რეიტინგში */
export const TOP_PRODUCTS = 10;

function totalsOf(orders: readonly Order[]): Totals {
  const sold = orders.filter(isSale);
  const revenue = roundGel(sold.reduce((sum, o) => sum + o.subtotal, 0));
  return {
    revenue,
    sales: sold.length,
    averageOrder: sold.length ? roundGel(revenue / sold.length) : 0,
    incoming: orders.length,
    closed: orders.filter((o) => o.orderStatus === "cancelled" || o.orderStatus === "abandoned")
      .length,
  };
}

function share(part: number, whole: number): number {
  return whole > 0 ? part / whole : 0;
}

/**
 * @param orders ორივე ჩარჩოს შეკვეთები ერთად — route ერთი მოთხოვნით კითხულობს
 * @param window მიმდინარე პერიოდი; წინა პერიოდი იმავე სიგრძისაა, უშუალოდ მის წინ
 */
export function buildReport(
  orders: readonly Order[],
  window: Window,
  granularity: Granularity,
): AnalyticsReport {
  const length = window.end - window.start;
  const previousWindow: Window = { start: window.start - length, end: window.start };

  const inWindow = (w: Window) => (o: Order) => o.createdAt >= w.start && o.createdAt < w.end;
  const current = orders.filter(inWindow(window));
  const previous = orders.filter(inWindow(previousWindow));
  const sold = current.filter(isSale);

  // ── დინამიკა ──
  const seriesFor = (list: readonly Order[], w: Window) => {
    const keys = bucketsBetween(w, granularity);
    const revenue = new Map(keys.map((k) => [k, 0]));
    const count = new Map(keys.map((k) => [k, 0]));
    for (const o of list.filter(isSale)) {
      const key = bucketKey(o.createdAt, granularity);
      if (!revenue.has(key)) continue;
      revenue.set(key, (revenue.get(key) ?? 0) + o.subtotal);
      count.set(key, (count.get(key) ?? 0) + 1);
    }
    return keys.map((k) => ({ key: k, revenue: roundGel(revenue.get(k) ?? 0), sales: count.get(k) ?? 0 }));
  };

  const now = seriesFor(current, window);
  const before = seriesFor(previous, previousWindow);

  /*
    ⚠ წინა პერიოდი **რიგითობით** უსწორდება და არა თარიღით: „ეს კვირის
    მესამე დღე" ↔ „წინა კვირის მესამე დღე". თვის ჭრილში ჭრილების
    რაოდენობა შეიძლება ერთით განსხვავდებოდეს — ზედმეტს წყვილი არ აქვს
    და `null` რჩება, ნულად არ ითვლება.
  */
  const series: SeriesPoint[] = now.map((point, i) => ({
    key: point.key,
    label: bucketLabel(point.key, granularity),
    revenue: point.revenue,
    sales: point.sales,
    previousRevenue: before[i] ? before[i].revenue : null,
  }));

  const totalRevenue = roundGel(sold.reduce((sum, o) => sum + o.subtotal, 0));

  // ── პროდუქტები ──
  const products = new Map<string, { title: string; qty: number; revenue: number; orders: Set<string> }>();
  for (const o of sold) {
    for (const item of o.items) {
      const entry = products.get(item.productId) ?? {
        title: item.title.ka || item.title.en || item.title.ru || item.productId,
        qty: 0,
        revenue: 0,
        orders: new Set<string>(),
      };
      entry.qty += item.qty;
      entry.revenue += item.lineTotal;
      entry.orders.add(o.id);
      products.set(item.productId, entry);
    }
  }
  const topProducts = [...products.entries()]
    .map(([productId, p]) => ({
      productId,
      title: p.title,
      qty: p.qty,
      revenue: roundGel(p.revenue),
      sales: p.orders.size,
      share: share(p.revenue, totalRevenue),
    }))
    .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty || a.title.localeCompare(b.title))
    .slice(0, TOP_PRODUCTS);

  // ── რეგიონები და გადახდის მეთოდები ──
  const group = <K extends string>(keyOf: (o: Order) => K) => {
    const map = new Map<K, { revenue: number; sales: number }>();
    for (const o of sold) {
      const k = keyOf(o);
      const entry = map.get(k) ?? { revenue: 0, sales: 0 };
      entry.revenue += o.subtotal;
      entry.sales += 1;
      map.set(k, entry);
    }
    return [...map.entries()]
      .map(([k, v]) => ({ key: k, revenue: roundGel(v.revenue), sales: v.sales, share: share(v.revenue, totalRevenue) }))
      .sort((a, b) => b.revenue - a.revenue);
  };

  const regions = group((o) => o.delivery.region).map(({ key, ...rest }) => ({
    region: key,
    label: key ? REGION_NAMES[key].ka : "მითითებული არ არის",
    ...rest,
  }));

  const methods = group((o) => o.payment.method).map(({ key, ...rest }) => ({
    method: key,
    label: PAYMENT_METHOD_LABEL[key],
    ...rest,
  }));

  return {
    granularity,
    totals: { current: totalsOf(current), previous: totalsOf(previous) },
    series,
    topProducts,
    regions,
    methods,
  };
}

/**
 * ცვლილება პროცენტებში; `null` — წინა პერიოდი ნულია და პროცენტი უაზროა
 * („0-დან 5-მდე" უსასრულო ზრდაა და არა +500%).
 */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}
