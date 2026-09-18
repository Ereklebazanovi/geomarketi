import { bankHasNoRecord } from "@/lib/order-status";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/types";

/**
 * კრედოს მერჩანტის კაბინეტი.
 *
 * ⚠ მისამართი აქ დუბლირდება `lib/payments/credo/config.ts`-თან, და ეს
 * განზრახაა: config სერვერული მოდულია (`process.env`-ს კითხულობს) და
 * პანელის კლიენტურ ბანდლში მისი შეთრევა ზედმეტია. ერთადერთი საერთო
 * მნიშვნელობა სტატიკური URL-ია.
 */
export const CREDO_CABINET_URL = "https://merchants.credo.ge";

/**
 * პანელის წარწერები.
 *
 * ⚠ პანელი ქართულენოვანია და `lib/ui-strings.ts`-ში არ შედის: ის საჯარო
 * საიტის სამენოვანი ტექსტებია. აქ მხოლოდ შიდა წარწერებია, რომლებსაც
 * მენეჯერი ხედავს.
 *
 * ⚠ ორივე რუკა `Record`-ია და არა `switch`: ახალი სტატუსის დამატებისას
 * TypeScript თავად იტყვის, თუ თარგმანი დაგავიწყდა.
 */

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  new: "ახალი",
  confirmed: "დადასტურებული",
  shipped: "გზაშია",
  completed: "დასრულებული",
  cancelled: "გაუქმებული",
  abandoned: "მიტოვებული",
};

/**
 * ღილაკის წარწერა — **მოქმედება** და არა მდგომარეობა.
 *
 * ⚠ ცალკე რუკაა იმიტომ, რომ „დადასტურებული" ნიშნულზე სწორია და ღილაკზე
 * არა: ღილაკი იმას უნდა ამბობდეს, რა მოხდება დაჭერის შემდეგ.
 *
 * ⚠ `new` და `abandoned` გადასვლის სამიზნე ვერასოდეს იქნება
 * (`lib/order-status.ts`), მაგრამ `Record` სრულ სიას ითხოვს — და ეს
 * კარგია: ახალი მდგომარეობის დამატებისას TypeScript თარგმანს შეგახსენებს.
 */
export const ORDER_STATUS_ACTION: Record<OrderStatus, string> = {
  new: "ახალზე დაბრუნება",
  confirmed: "დადასტურება",
  shipped: "გაგზავნილად მონიშვნა",
  completed: "დასრულებულად მონიშვნა",
  cancelled: "გაუქმება",
  abandoned: "მიტოვებულად მონიშვნა",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "მიმდინარეობს განხილვა",
  action_required: "კლიენტის მოქმედებას ელოდება",
  approved: "დამტკიცებულია",
  committed: "ხელმოწერილია — გასაგზავნია",
  settled: "თანხა ჩაირიცხა",
  declined: "ბანკმა უარი თქვა",
  cancelled: "გაუქმებულია",
  expired: "ვადა ამოიწურა",
  refunded: "თანხა დაბრუნებულია",
};

/**
 * გადახდის წარწერა პანელისთვის — **ბანკის ჩანაწერის გათვალისწინებით**.
 *
 * ⚠ `PAYMENT_STATUS_LABEL`-ს პირდაპირ ნუ გამოიყენებ იქ, სადაც შეკვეთის
 * კონტექსტი გაქვს: `pending` ორ სხვადასხვა რამეს ნიშნავს — „ბანკი
 * იხილავს" და „ბანკს განაცხადი არ მიუღია". იხ. `bankHasNoRecord`.
 */
export function paymentStatusLabel(
  status: PaymentStatus,
  method: PaymentMethod,
  providerStatus?: string | number | null,
): string {
  if (bankHasNoRecord(method, status, providerStatus)) return "ბანკს განაცხადი არ მიუღია";
  return PAYMENT_STATUS_LABEL[status];
}

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  card: "ბარათით ონლაინ",
  cash_on_delivery: "გადახდა კურიერთან",
  installment: "განვადება",
};

/** ფერის კლასი სტატუსის ნიშნულისთვის — ერთი წყარო ორივე გვერდისთვის. */
export function paymentTone(status: PaymentStatus): string {
  if (status === "committed" || status === "settled") return "bg-success-soft text-success";
  if (status === "declined" || status === "cancelled" || status === "expired") {
    return "bg-danger-soft text-danger";
  }
  if (status === "action_required") return "bg-warning-soft text-warning";
  return "bg-surface-alt text-muted";
}

export function orderTone(status: OrderStatus): string {
  if (status === "completed") return "bg-success-soft text-success";
  if (status === "cancelled" || status === "abandoned") return "bg-danger-soft text-danger";
  if (status === "shipped" || status === "confirmed") return "bg-accent-soft text-accent";
  return "bg-surface-alt text-muted";
}

/**
 * საქონლის გაგზავნა შეიძლება თუ არა.
 *
 * ⚠ კრედოში ხელშეკრულების ხელმოწერა (`DOCUMENT_ASSIGNED` → `committed`)
 * ნიშნავს, რომ მაღაზიამ ნივთი უნდა გააგზავნოს. სწორედ ეს ერთადერთი
 * მდგომარეობაა, სადაც დაგვიანება პირდაპირ გაყიდვას აზარალებს — ამიტომ
 * სიის პირველი ჩანართიც ამაზეა აწყობილი.
 *
 * ⚠ თანხის ჩარიცხვა ავტომატურია: ბანკმა დაადასტურა (2026-09-17), რომ
 * ავტოდელივერი ჩართულია და კაბინეტში ხელით მონიშვნა საჭირო არ არის.
 */
export function needsDispatch(paymentStatus: PaymentStatus, orderStatus: OrderStatus): boolean {
  if (paymentStatus !== "committed") return false;
  return orderStatus === "new" || orderStatus === "confirmed";
}

/**
 * თარიღი პანელში — `17.09.2026, 17:45`.
 *
 * ⚠ **`Intl`-ის ნაცვლად ხელით.** აქამდე `Intl.DateTimeFormat("ka-GE", …)`
 * იდგა და შედეგი გარემოზე იყო დამოკიდებული: სრული ICU-ს მქონე Node
 * სწორ ქართულ ფორმატს აბრუნებს, მინიმალური ICU-ს მქონე გარემო კი
 * `ka-GE`-ს ვერ პოულობს და ჩუმად `en-US`-ზე გადადის — `09/17/2026,
 * 05:45 PM`. ფინანსურ ჟურნალში ორაზროვანი თარიღი (17.09 თუ 09.17?)
 * დაუშვებელია, მით უმეტეს მაშინ, როცა ის ბანკთან დავის მტკიცებულებაა.
 *
 * ⚠ იგივე მიდგომა აქვს მყიდველის საჯარო გვერდს
 * (`app/[locale]/orders/[publicToken]/page.tsx` → `formatMoment`).
 */
export function formatMoment(ms: number): string {
  if (!ms) return "—";

  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");

  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
