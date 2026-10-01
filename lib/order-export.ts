import { REGION_NAMES } from "../content/regions.ts";
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, paymentStatusLabel } from "./admin-labels.ts";
import { roundGel } from "./money.ts";
import { formatGeorgianPhone } from "./phone.ts";
import {
  FULFILLABLE_PAYMENT_STATUSES,
  type Order,
  type PaymentProviderId,
} from "../types/index.ts";

/**
 * შეკვეთების ექსპორტი ბუღალტერიისთვის — **Firestore-ის გარეშე**.
 *
 * ⚠ ფაილი სუფთაა და შედარებით იმპორტებს იყენებს, რომ `node --test`-მა
 * პირდაპირ შეძლოს მისი ჩატვირთვა. ბაზიდან წაკითხვა route-შია
 * (`app/api/admin/orders/export/route.ts`), აქ მხოლოდ `Order[]` → ფაილი.
 *
 * ⚠ სტრიქონების აგება (`orderToRow`) და სერიალიზაცია (`toCsv`) განზრახ
 * ცალკეა: Excel-ის ფორმატი (XLSX) მომავალში იმავე სტრიქონებს მიიღებს და
 * სვეტების სია მეორედ არ დაიწერება.
 */

/** Georgia UTC+4-ზეა, ზაფხულის დროის გარეშე (2005 წლიდან). */
const TBILISI_OFFSET_MS = 4 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * ერთ ფაილში მაქსიმუმ რამდენი შეკვეთა.
 *
 * ⚠ ზღვრის გადაჭარბებაზე ფაილი **არ იჭრება** — მოთხოვნა უარყოფილია და
 * პერიოდის შემცირებას ვთხოვთ. ჩუმად მოჭრილი საბუღალტრო ამონაწერი
 * მცდარ ციფრებს მისცემდა ბუღალტერს და ამას ვერავინ შეამჩნევდა.
 *
 * ⚠ კვოტა: თითო შეკვეთა = ერთი წაკითხვა. 2 000 დღიური უფასო ლიმიტის
 * (50 000) 4%-ია, ანუ ერთი ექსპორტი საიტს ვერ გააჩერებს.
 */
export const MAX_EXPORT_ROWS = 2000;

/** პერიოდის ზედა ზღვარი — წელიწადზე მეტი ერთ ფაილში ბუღალტერიას არ სჭირდება. */
export const MAX_EXPORT_DAYS = 366;

export type ExportCell = string | number | null;

export type ExportRange = {
  /** `YYYY-MM-DD`, თბილისის დროით — ფაილის სახელისთვის */
  from: string;
  to: string;
  /** პირველი დღის თბილისური შუაღამე, epoch ms */
  start: number;
  /** ბოლო დღის **მომდევნო** შუაღამე — `createdAt < end` */
  end: number;
};

/** `2026-09-01` → თბილისის შუაღამე epoch ms-ში; არავალიდურზე `null`. */
export function parseTbilisiDay(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);

  /*
    ⚠ `Date.UTC` არარსებულ თარიღს ჩუმად გადაწევს (`2026-02-30` → 2 მარტი).
    ექსპორტი სხვა პერიოდს დააბრუნებდა, ვიდრე მენეჯერმა აირჩია.
  */
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return utc - TBILISI_OFFSET_MS;
}

export function resolveExportRange(
  fromRaw: string,
  toRaw: string,
): { ok: true; range: ExportRange } | { ok: false; error: string } {
  const start = parseTbilisiDay(fromRaw);
  const last = parseTbilisiDay(toRaw);

  if (start === null || last === null) {
    return { ok: false, error: "თარიღი არასწორია (მოსალოდნელია YYYY-MM-DD)" };
  }
  if (last < start) {
    return { ok: false, error: "საწყისი თარიღი საბოლოოზე გვიანაა" };
  }

  const end = last + DAY_MS;
  if ((end - start) / DAY_MS > MAX_EXPORT_DAYS) {
    return { ok: false, error: `პერიოდი ${MAX_EXPORT_DAYS} დღეს არ უნდა აღემატებოდეს` };
  }

  return { ok: true, range: { from: fromRaw.trim(), to: toRaw.trim(), start, end } };
}

/**
 * `2026-09-27 14:05`, თბილისის დროით.
 *
 * ⚠ **არა `formatMoment`** (`lib/admin-labels.ts`). ის მანქანის ლოკალურ
 * დროს იყენებს და პანელში სწორია, რადგან ბრაუზერი საქართველოშია. ექსპორტი
 * კი სერვერზე იკრიბება, Vercel-ის სერვერი UTC-ზეა და ყველა დრო ოთხი
 * საათით ადრე ჩაიწერებოდა — 02:00-ზე გაფორმებული შეკვეთა წინა დღეზე.
 *
 * ⚠ ISO-ს მსგავსი ფორმა Excel-ს თარიღად ესმის ნებისმიერ რეგიონულ
 * პარამეტრზე; `27.09.2026` კი ზოგან ტექსტად რჩება.
 */
export function formatTbilisiMoment(ms: number): string {
  if (!ms) return "";

  const d = new Date(ms + TBILISI_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, "0");

  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

const PROVIDER_LABEL: Record<PaymentProviderId, string> = {
  credo: "კრედო ბანკი",
  bog: "საქართველოს ბანკი",
  tbc: "თიბისი ბანკი",
  invoice: "ინვოისი",
};

function itemsSummary(order: Order): string {
  return order.items
    .map((item) => {
      const title = item.title.ka || item.title.en || item.title.ru;
      const name = item.sku ? `${item.sku} ${title}` : title;
      return `${name} × ${item.qty}`;
    })
    .join("; ");
}

/**
 * ბანკის საკომისიო ლარებში.
 *
 * ⚠ მხოლოდ `committed`/`settled`-ზე. საკომისიო ჩარიცხვისას იჭრება;
 * უარყოფილ ან მიტოვებულ განაცხადზე ციფრი ბუღალტერს არარსებულ ხარჯს
 * აჩვენებდა.
 *
 * ⚠ ფუძე `subtotal`-ია და არა `total`: ბანკი მხოლოდ საქონელს აფინანსებს,
 * მიწოდება კურიერთან ცალკე იხდება (`lib/start-payment.ts`).
 */
function feeAmount(order: Order): number | null {
  const { method, status, feeRate } = order.payment;
  if (method === "cash_on_delivery" || feeRate <= 0) return null;
  if (!FULFILLABLE_PAYMENT_STATUSES.includes(status)) return null;
  return roundGel(order.subtotal * feeRate);
}

/**
 * სვეტები — სათაური და მნიშვნელობა **ერთ ადგილას**.
 *
 * ⚠ ორი ცალკე სია (სათაურები და სტრიქონი) ადრე თუ გვიან დაშორდებოდა და
 * „ჯამი" „მიწოდების" სვეტში აღმოჩნდებოდა — ბუღალტერიაში ყველაზე ძნელად
 * შესამჩნევი შეცდომა.
 */
const COLUMNS: ReadonlyArray<{ header: string; value: (order: Order) => ExportCell }> = [
  { header: "შეკვეთა", value: (o) => o.orderNumber },
  { header: "თარიღი", value: (o) => formatTbilisiMoment(o.createdAt) },
  { header: "შეკვეთის სტატუსი", value: (o) => ORDER_STATUS_LABEL[o.orderStatus] },
  { header: "გადახდის მეთოდი", value: (o) => PAYMENT_METHOD_LABEL[o.payment.method] },
  {
    header: "პროვაიდერი",
    value: (o) => (o.payment.providerId ? PROVIDER_LABEL[o.payment.providerId] : ""),
  },
  {
    header: "გადახდის სტატუსი",
    value: (o) => paymentStatusLabel(o.payment.status, o.payment.method, o.payment.providerStatus),
  },
  /* ბანკის ამონაწერთან შესადარებლად — `GM26090042A1` */
  { header: "ბანკის კოდი", value: (o) => o.payment.externalOrderCode ?? "" },
  { header: "მყიდველი", value: (o) => o.customer.name },
  /*
    ⚠ ჯგუფებად (`555 12 34 56`) და არა `995555123456`-ად: Excel გრძელ
    ციფრს რიცხვად აქცევს და `9.96E+11`-ს აჩვენებს.
  */
  { header: "ტელეფონი", value: (o) => formatGeorgianPhone(o.customer.phone) },
  { header: "ელფოსტა", value: (o) => o.customer.email ?? "" },
  {
    header: "რეგიონი",
    value: (o) => (o.delivery.region ? REGION_NAMES[o.delivery.region].ka : ""),
  },
  { header: "ქალაქი", value: (o) => o.delivery.city },
  { header: "მისამართი", value: (o) => o.delivery.address },
  { header: "პროდუქცია", value: itemsSummary },
  { header: "ერთეული", value: (o) => o.items.reduce((sum, item) => sum + item.qty, 0) },
  { header: "საქონელი (₾)", value: (o) => roundGel(o.subtotal) },
  { header: "მიწოდება (₾)", value: (o) => roundGel(o.deliveryFee) },
  { header: "მიწოდება დასაზუსტებელია", value: (o) => (o.deliveryFeePending ? "კი" : "") },
  { header: "ჯამი (₾)", value: (o) => roundGel(o.total) },
  {
    header: "საკომისიო (%)",
    value: (o) => (o.payment.feeRate > 0 ? roundGel(o.payment.feeRate * 100) : null),
  },
  { header: "საკომისიო (₾)", value: feeAmount },
  /* ბანკის ციფრი, არა ჩვენი — იხ. `OrderPayment.providerAmount` */
  { header: "ბანკში დარეგისტრირებული (₾)", value: (o) => o.payment.providerAmount },
];

export const EXPORT_HEADER: readonly string[] = COLUMNS.map((c) => c.header);

export function orderToRow(order: Order): ExportCell[] {
  return COLUMNS.map((c) => c.value(order));
}

/**
 * ერთი უჯრა CSV-ში.
 *
 * ⚠ **ფორმულის ინექცია.** სახელს, ქალაქს და მისამართს მყიდველი წერს.
 * `=`, `+`, `-` ან `@`-ით დაწყებულ ტექსტს Excel ფორმულად ასრულებს —
 * `=HYPERLINK(...)` ბუღალტრის კომპიუტერზე ბმულად გაიხსნებოდა. ასეთ ტექსტს
 * წინ `'` ემატება და ის ტექსტად რჩება.
 *
 * ⚠ რიცხვი არ ეხება ამ წესს: რიცხვს მხოლოდ ჩვენი კოდი წერს.
 */
export function csvCell(value: ExportCell | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";

  let text = value;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;

  return text;
}

/**
 * CSV: UTF-8 BOM-ით, მძიმით, `\r\n` ხაზებით (RFC 4180).
 *
 * ⚠ BOM სავალდებულოა: მის გარეშე Excel ფაილს Windows-1252-ად კითხულობს და
 * ქართული ტექსტი უაზრო სიმბოლოებად იქცევა.
 *
 * ⚠ რატომ მძიმე და არა წერტილ-მძიმე. Excel ორმაგი დაწკაპუნებისას
 * Windows-ის „სიის გამყოფს" იყენებს: en-US-ზე ის მძიმეა, ka-GE და ru-RU-ზე
 * წერტილ-მძიმე. ორივეზე მომუშავე CSV არ არსებობს. მძიმე **ხმამაღლა**
 * ფუჭდება — ყველაფერი ერთ სვეტში ჩანს და ამას ყველა შეამჩნევს. წერტილ-მძიმე
 * + ათწილადი წერტილი კი en-US-ზე ჩუმად ფუჭდებოდა (`13.5` თარიღად იქცევა).
 * ორივე პრობლემას XLSX ხურავს; სტრიქონები მისთვის უკვე მზადაა.
 */
export function toCsv(rows: readonly (readonly ExportCell[])[]): string {
  return `﻿${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export function buildOrdersCsv(orders: readonly Order[]): string {
  return toCsv([EXPORT_HEADER, ...orders.map(orderToRow)]);
}

/** `geomarti-orders_2026-09-01_2026-09-30.csv` — მხოლოდ ლათინური, Content-Disposition-ისთვის */
export function exportFileName(range: Pick<ExportRange, "from" | "to">): string {
  return `geomarti-orders_${range.from}_${range.to}.csv`;
}
