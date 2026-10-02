import { REGION_NAMES } from "../content/regions.ts";
import { PAYMENT_METHOD_LABEL } from "./admin-labels.ts";
import { roundGel } from "./money.ts";
import {
  DAY_MS,
  parseTbilisiDay,
  shiftDayKeyByYears,
  tbilisiDayKey,
  type DayRange,
} from "./tbilisi-time.ts";
import type { LeadStatus, Order, PaymentMethod, RegionId } from "../types/index.ts";

/**
 * გაყიდვების ანალიტიკა — **Firestore-ის გარეშე**.
 *
 * ⚠ route (`app/api/admin/analytics/route.ts`) მხოლოდ შეკვეთებს და
 * მოთხოვნებს კითხულობს; ყოველი ციფრი აქ ითვლება. ასე `node --test` მას ბაზის გარეშე ამოწმებს,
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

// ── შედარების პერიოდი ──

/**
 * - `previous` — იმავე სიგრძის პერიოდი უშუალოდ წინ (შეთავაზების §3);
 * - `year` — იგივე თარიღები შარშან. სეზონური ბიზნესისთვის (კონდიციონერი
 *   ზაფხულში, გამათბობელი ზამთარში) ეს უფრო პატიოსანი შედარებაა:
 *   აგვისტოს „წინა პერიოდი" ივლისია და იქ ზრდა სეზონის ეფექტია.
 */
export type CompareMode = "previous" | "year";

export function isCompareMode(value: unknown): value is CompareMode {
  return value === "previous" || value === "year";
}

export type CompareWindow = Window & { from: string; to: string };

export function compareWindowFor(range: DayRange, mode: CompareMode): CompareWindow {
  if (mode === "previous") {
    const length = range.end - range.start;
    const start = range.start - length;
    return { start, end: range.start, from: tbilisiDayKey(start), to: tbilisiDayKey(range.start - 1) };
  }

  const from = shiftDayKeyByYears(range.from, -1);
  const to = shiftDayKeyByYears(range.to, -1);
  return {
    start: parseTbilisiDay(from) as number,
    end: (parseTbilisiDay(to) as number) + DAY_MS,
    from,
    to,
  };
}

// ── შეკვეთის ბედი ──

/**
 * რით დამთავრდა შეკვეთა — ყოველი შეკვეთა ზუსტად ერთ კატეგორიაშია.
 *
 * ⚠ რიგითობას მნიშვნელობა აქვს: ბანკის უარი `cancelled`-ზე ადრე მოწმდება,
 * რადგან უარყოფილ განვადებას პოლინგი თავადვე აუქმებს — `orderStatus`
 * ორივე შემთხვევაში „გაუქმებულია", მიზეზი კი სხვადასხვაა: ერთი ბანკის
 * გადაწყვეტილებაა, მეორე — მყიდველის ან მენეჯერის.
 */
export type Outcome = "sold" | "open" | "cancelled" | "declined" | "abandoned";

export const OUTCOMES: readonly Outcome[] = ["sold", "open", "cancelled", "declined", "abandoned"];

export const OUTCOME_LABEL: Record<Outcome, string> = {
  sold: "გაყიდული",
  open: "მიმდინარე",
  cancelled: "გაუქმებული",
  declined: "ბანკის უარი",
  abandoned: "მიტოვებული",
};

export function orderOutcome(order: Pick<Order, "orderStatus" | "payment">): Outcome {
  if (isSale(order)) return "sold";
  if (order.payment.status === "declined") return "declined";
  if (order.orderStatus === "abandoned" || order.payment.status === "expired") return "abandoned";
  if (order.orderStatus === "cancelled") return "cancelled";
  return "open";
}

// ── მოთხოვნები ──

/** „მოითხოვე შეთავაზება" — მხოლოდ ის, რაც ანალიტიკას სჭირდება */
export type LeadInput = {
  createdAt: number;
  productId: string;
  productTitle: string;
  status: LeadStatus;
};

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
  /** „მოითხოვე შეთავაზება" — პერიოდში შემოსული */
  leads: number;
  /** მათგან დამუშავებული */
  leadsDone: number;
};

export type SeriesPoint = {
  key: string;
  label: string;
  revenue: number;
  sales: number;
  /** შედარების პერიოდის იმავე რიგითი ჭრილი; `null` — ასეთი ჭრილი იქ არ არის */
  previousRevenue: number | null;
};

export type LeadSeriesPoint = {
  key: string;
  label: string;
  count: number;
  previousCount: number | null;
};

export type ShareRow = { revenue: number; sales: number; share: number };

export type AnalyticsReport = {
  granularity: Granularity;
  totals: { current: Totals; previous: Totals };
  series: SeriesPoint[];
  leadSeries: LeadSeriesPoint[];
  outcomes: Array<{ key: Outcome; label: string; count: number; share: number }>;
  topProducts: Array<ShareRow & { productId: string; title: string; qty: number }>;
  topRequested: Array<{ productId: string; title: string; count: number; share: number }>;
  regions: Array<ShareRow & { region: RegionId | ""; label: string }>;
  methods: Array<ShareRow & { method: PaymentMethod; label: string }>;
};

/** რასაც route პასუხში აბრუნებს — ანგარიში + რომელი პერიოდები შედარდა */
export type AnalyticsResponse = AnalyticsReport & {
  range: { from: string; to: string };
  compare: { mode: CompareMode; from: string; to: string };
};

/** რამდენი პროდუქტი ჩანს რეიტინგში */
export const TOP_PRODUCTS = 10;

function totalsOf(orders: readonly Order[], leads: readonly LeadInput[]): Totals {
  const sold = orders.filter(isSale);
  const revenue = roundGel(sold.reduce((sum, o) => sum + o.subtotal, 0));
  return {
    revenue,
    sales: sold.length,
    averageOrder: sold.length ? roundGel(revenue / sold.length) : 0,
    incoming: orders.length,
    closed: orders.filter((o) => o.orderStatus === "cancelled" || o.orderStatus === "abandoned")
      .length,
    leads: leads.length,
    leadsDone: leads.filter((l) => l.status === "done").length,
  };
}

function share(part: number, whole: number): number {
  return whole > 0 ? part / whole : 0;
}

/**
 * მნიშვნელობები ჭრილებად, ცარიელების ჩათვლით.
 *
 * ⚠ წყარო ჩარჩოს გარეთ რომ ჩანაწერს შეიცავდეს, ის ჩუმად გამოტოვდება და
 * არა ბოლო ჭრილში ჩაყრით — სხვაგვარად კიდის სვეტი ყალბად გაიზრდებოდა.
 */
function bucketize<T>(
  items: readonly T[],
  w: Window,
  granularity: Granularity,
  at: (item: T) => number,
  weight: (item: T) => number,
): Array<{ key: string; total: number; count: number }> {
  const keys = bucketsBetween(w, granularity);
  const totals = new Map(keys.map((k) => [k, { total: 0, count: 0 }]));
  for (const item of items) {
    const entry = totals.get(bucketKey(at(item), granularity));
    if (!entry) continue;
    entry.total += weight(item);
    entry.count += 1;
  }
  return keys.map((k) => ({ key: k, ...(totals.get(k) as { total: number; count: number }) }));
}

/**
 * @param orders ორივე ჩარჩოს შეკვეთები ერთად (დუბლიკატების გარეშე)
 * @param window მიმდინარე პერიოდი
 * @param options.compare შედარების ჩარჩო; ნაგულისხმევად — იმავე სიგრძის, უშუალოდ წინ
 * @param options.leads ორივე ჩარჩოს მოთხოვნები
 */
export function buildReport(
  orders: readonly Order[],
  window: Window,
  granularity: Granularity,
  options: { compare?: Window; leads?: readonly LeadInput[] } = {},
): AnalyticsReport {
  const compare: Window = options.compare ?? {
    start: window.start - (window.end - window.start),
    end: window.start,
  };
  const leads = options.leads ?? [];

  const inWindow =
    (w: Window) =>
    <T extends { createdAt: number }>(item: T) =>
      item.createdAt >= w.start && item.createdAt < w.end;

  const current = orders.filter(inWindow(window));
  const previous = orders.filter(inWindow(compare));
  const currentLeads = leads.filter(inWindow(window));
  const previousLeads = leads.filter(inWindow(compare));
  const sold = current.filter(isSale);

  // ── დინამიკა ──
  /*
    ⚠ შედარების პერიოდი **რიგითობით** უსწორდება და არა თარიღით: „ეს კვირის
    მესამე დღე" ↔ „წინა კვირის მესამე დღე". თვის ჭრილში ჭრილების
    რაოდენობა შეიძლება ერთით განსხვავდებოდეს — ზედმეტს წყვილი არ აქვს
    და `null` რჩება, ნულად არ ითვლება.
  */
  const salesNow = bucketize(current.filter(isSale), window, granularity, (o) => o.createdAt, (o) => o.subtotal);
  const salesBefore = bucketize(previous.filter(isSale), compare, granularity, (o) => o.createdAt, (o) => o.subtotal);

  const series: SeriesPoint[] = salesNow.map((point, i) => ({
    key: point.key,
    label: bucketLabel(point.key, granularity),
    revenue: roundGel(point.total),
    sales: point.count,
    previousRevenue: salesBefore[i] ? roundGel(salesBefore[i].total) : null,
  }));

  const leadsNow = bucketize(currentLeads, window, granularity, (l) => l.createdAt, () => 1);
  const leadsBefore = bucketize(previousLeads, compare, granularity, (l) => l.createdAt, () => 1);

  const leadSeries: LeadSeriesPoint[] = leadsNow.map((point, i) => ({
    key: point.key,
    label: bucketLabel(point.key, granularity),
    count: point.count,
    previousCount: leadsBefore[i] ? leadsBefore[i].count : null,
  }));

  // ── შეკვეთების ბედი ──
  /*
    ⚠ ხუთივე კატეგორია ყოველთვის ბრუნდება, ნულოვანიც — ფიქსირებული
    რიგით. ეკრანზე ფერი კატეგორიას მიჰყვება და არა რიგს: „ბანკის უარი"
    ყოველთვის წითელია, თუნდაც რომელიმე სხვა კატეგორია ცარიელი იყოს.
  */
  const outcomeCounts = new Map<Outcome, number>(OUTCOMES.map((o) => [o, 0]));
  for (const o of current) {
    const key = orderOutcome(o);
    outcomeCounts.set(key, (outcomeCounts.get(key) ?? 0) + 1);
  }
  const outcomes = OUTCOMES.map((key) => ({
    key,
    label: OUTCOME_LABEL[key],
    count: outcomeCounts.get(key) ?? 0,
    share: share(outcomeCounts.get(key) ?? 0, current.length),
  }));

  const totalRevenue = roundGel(sold.reduce((sum, o) => sum + o.subtotal, 0));

  // ── გაყიდული პროდუქტები ──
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

  // ── მოთხოვნადი პროდუქტები ──
  /*
    ⚠ გასაღები `productId`-ია; მის გარეშე (ძველი ან ზოგადი მოთხოვნა) —
    სათაური. სათაური ბოლო ჩანაწერიდან მოდის: პროდუქტს სახელი შეიძლება
    გადაერქვას და ახალი სახელი უფრო გასაგებია.
  */
  const requested = new Map<string, { title: string; count: number }>();
  for (const lead of currentLeads) {
    const key = lead.productId || `title:${lead.productTitle}`;
    const entry = requested.get(key) ?? { title: lead.productTitle || "პროდუქტი მითითებული არ არის", count: 0 };
    entry.count += 1;
    if (lead.productTitle) entry.title = lead.productTitle;
    requested.set(key, entry);
  }
  const topRequested = [...requested.entries()]
    .map(([key, r]) => ({
      productId: key.startsWith("title:") ? "" : key,
      title: r.title,
      count: r.count,
      share: share(r.count, currentLeads.length),
    }))
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))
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
    totals: {
      current: totalsOf(current, currentLeads),
      previous: totalsOf(previous, previousLeads),
    },
    series,
    leadSeries,
    outcomes,
    topProducts,
    topRequested,
    regions,
    methods,
  };
}

/**
 * ცვლილება პროცენტებში; `null` — შედარების პერიოდი ნულია და პროცენტი უაზროა
 * („0-დან 5-მდე" უსასრულო ზრდაა და არა +500%).
 */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}
