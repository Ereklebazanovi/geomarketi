import { REGION_NAMES } from "../content/regions.ts";
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, paymentStatusLabel } from "./admin-labels.ts";
import { roundGel } from "./money.ts";
import { formatGeorgianPhone } from "./phone.ts";
import { buildXlsx, excelSerial, type XlsxCell, type XlsxColumn } from "./xlsx.ts";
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
 * ⚠ ფორმატი XLSX-ია და არა CSV (2026-10-01). CSV-ს სვეტის სიგანე არ აქვს
 * და Excel-ში ქართულ/რუსულ რეგიონულ პარამეტრებზე ერთ სვეტად იშლებოდა.
 * იხ. `lib/xlsx.ts`.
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

const PROVIDER_LABEL: Record<PaymentProviderId, string> = {
  credo: "კრედო ბანკი",
  bog: "საქართველოს ბანკი",
  tbc: "თიბისი ბანკი",
  invoice: "ინვოისი",
};

/** „განვადება · კრედო ბანკი" — მეთოდი და ბანკი ერთ სვეტში */
function paymentLabel(order: Order): string {
  const method = PAYMENT_METHOD_LABEL[order.payment.method];
  const provider = order.payment.providerId ? PROVIDER_LABEL[order.payment.providerId] : "";
  return provider ? `${method} · ${provider}` : method;
}

/**
 * რეგიონი, ქალაქი, მისამართი — ერთ უჯრაში.
 *
 * ⚠ ქალაქი, რომელიც რეგიონს ემთხვევა („თბილისი, თბილისი"), ერთხელ იწერება.
 */
function addressLabel(order: Order): string {
  const { region, city, address } = order.delivery;
  const regionName = region ? REGION_NAMES[region].ka : "";
  const parts = [regionName, city.trim() === regionName ? "" : city.trim(), address.trim()];
  return parts.filter(Boolean).join(", ");
}

function itemsSummary(order: Order): string {
  return order.items
    .map((item) => {
      const title = item.title.ka || item.title.en || item.title.ru;
      return `${title} × ${item.qty}`;
    })
    .join("; ");
}

/**
 * მიწოდება: ციფრი, ან „შესათანხმებელი".
 *
 * ⚠ ტექსტი და არა 0: ნული „უფასოს" ნიშნავს, დასაზუსტებელი მიწოდება კი
 * კურიერთან ცალკე იხდება — ბუღალტერმა ეს ორი არ უნდა აურიოს. `SUM`
 * ტექსტიან უჯრას უბრალოდ გამოტოვებს.
 */
function deliveryCell(order: Order): XlsxCell {
  return order.deliveryFeePending ? "შესათანხმებელი" : roundGel(order.deliveryFee);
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
 * სვეტები — სათაური, ტიპი და მნიშვნელობა **ერთ ადგილას**.
 *
 * ⚠ ორი ცალკე სია (სათაურები და სტრიქონი) ადრე თუ გვიან დაშორდებოდა და
 * „ჯამი" „მიწოდების" სვეტში აღმოჩნდებოდა — ბუღალტერიაში ყველაზე ძნელად
 * შესამჩნევი შეცდომა.
 *
 * ⚠ სია განზრახ მოკლეა (2026-10-01, 22 → 13). ამოღებულია ის, რაც
 * ბუღალტერს არ სჭირდება ან სხვა სვეტიდან იკითხება: ბანკის კოდი
 * (`GM26090002A1` შეკვეთის ნომრით იწყება), ელფოსტა, ერთეულების ჯამი,
 * საკომისიოს პროცენტი, ბანკში დარეგისტრირებული თანხა (შეუსაბამობას
 * პანელი ისედაც აჩვენებს). მეთოდი და პროვაიდერი, რეგიონი და მისამართი
 * გაერთიანდა.
 */
const COLUMNS: ReadonlyArray<XlsxColumn & { value: (order: Order) => XlsxCell }> = [
  { header: "შეკვეთა", kind: "text", value: (o) => o.orderNumber },
  {
    header: "თარიღი",
    kind: "date",
    /*
      ⚠ თბილისის საათით. სერვერი UTC-ზეა და სარტყლის გარეშე 02:00-ზე
      გაფორმებული შეკვეთა წინა დღეზე ჩაიწერებოდა.
    */
    value: (o) => (o.createdAt ? excelSerial(o.createdAt, TBILISI_OFFSET_MS) : null),
  },
  { header: "სტატუსი", kind: "text", value: (o) => ORDER_STATUS_LABEL[o.orderStatus] },
  { header: "გადახდა", kind: "text", value: paymentLabel },
  {
    header: "გადახდის სტატუსი",
    kind: "text",
    value: (o) => paymentStatusLabel(o.payment.status, o.payment.method, o.payment.providerStatus),
  },
  { header: "მყიდველი", kind: "text", value: (o) => o.customer.name },
  { header: "ტელეფონი", kind: "text", value: (o) => formatGeorgianPhone(o.customer.phone) },
  { header: "მისამართი", kind: "text", value: addressLabel },
  { header: "პროდუქცია", kind: "text", value: itemsSummary },
  { header: "საქონელი (₾)", kind: "money", value: (o) => roundGel(o.subtotal) },
  { header: "მიწოდება (₾)", kind: "money", value: deliveryCell },
  { header: "ჯამი (₾)", kind: "money", value: (o) => roundGel(o.total) },
  { header: "ბანკის საკომისიო (₾)", kind: "money", value: feeAmount },
];

export const EXPORT_HEADER: readonly string[] = COLUMNS.map((c) => c.header);

export function orderToRow(order: Order): XlsxCell[] {
  return COLUMNS.map((c) => c.value(order));
}

export function buildOrdersXlsx(orders: readonly Order[]): Uint8Array {
  return buildXlsx({
    name: "შეკვეთები",
    columns: COLUMNS.map(({ header, kind }) => ({ header, kind })),
    rows: orders.map(orderToRow),
  });
}

/** `geomarti-orders_2026-09-01_2026-09-30.xlsx` — მხოლოდ ლათინური, Content-Disposition-ისთვის */
export function exportFileName(range: Pick<ExportRange, "from" | "to">): string {
  return `geomarti-orders_${range.from}_${range.to}.xlsx`;
}
