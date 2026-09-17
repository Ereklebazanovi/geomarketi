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
