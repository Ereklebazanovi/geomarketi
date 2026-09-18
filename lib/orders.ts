import { randomBytes } from "node:crypto";
import {
  MAX_EDIT_VALUE,
  MAX_ORDER_EDITS,
  MAX_ORDER_STATUS_EVENTS,
  MAX_PAYMENT_EVENTS,
  type OrderEdit,
  type OrderStatusEvent,
  type PaymentEvent,
} from "../types/index.ts";

/**
 * შეკვეთის იდენტიფიკატორები — **Firestore-ის გარეშე**.
 *
 * ⚠ იმპორტები შედარებითი გზითაა და ფაილი სუფთაა, რომ `node --test`-ით
 * შემოწმდეს ცოცხალ ბაზასთან მიმართვის გარეშე.
 */

/**
 * ადამიანისთვის წასაკითხი ნომერი: `GM` + წელი + თვე + რიგითობა.
 *
 * ⚠ მხოლოდ ლათინური და ციფრები. ეს არ არის ესთეტიკა: იმავე სტრიქონიდან
 * გამოიყვანება ბანკისთვის გასაგზავნი `orderCode`, კრედოს დოკუმენტაცია კი
 * მას „alpha-numeric"-ს უწოდებს. დეფისიანი `GM-2609-0042` შეიძლება არ
 * გაიაროს და ეს მხოლოდ პირველ ცოცხალ განვადებაზე გამოჩნდებოდა.
 *
 * ⚠ მრიცხველი გლობალურია და თვეზე არ იყრება. თარიღი პრეფიქსში მხოლოდ
 * წასაკითხობისთვისაა — უნიკალურობას რიგითობა იძლევა. თვეზე ჩამოყრა
 * ორ სხვადასხვა შეკვეთას ერთსა და იმავე ნომერს მისცემდა.
 *
 * @param seq `counters/orders`-ის ახალი მნიშვნელობა (1-დან)
 */
export function formatOrderNumber(seq: number, at: Date = new Date()): string {
  const yy = String(at.getFullYear() % 100).padStart(2, "0");
  const mm = String(at.getMonth() + 1).padStart(2, "0");
  // padStart მხოლოდ ლამაზი სიგრძისთვისაა; 9999-ის შემდეგ ნომერი უბრალოდ გაგრძელდება
  return `GM${yy}${mm}${String(seq).padStart(4, "0")}`;
}

/** ბანკის მხარეს დაშვებული სიგრძე (კრედოს დოკუმენტაცია). */
export const MAX_EXTERNAL_CODE = 50;

/**
 * ბანკისთვის გასაგზავნი კოდი ერთი მცდელობისთვის: `GM26090042A1`.
 *
 * ⚠ რატომ არ არის ის უბრალოდ `orderNumber`: კრედო `orderCode`-ის
 * უნიკალურობას ითხოვს და განმეორებაზე `duplicated data`-ს აბრუნებს.
 * თუ კლიენტმა გადახდა ვერ დაასრულა და ხელახლა ცდის, ბანკს **ახალი** კოდი
 * სჭირდება — თორემ მეორე მცდელობა საერთოდ ვერ დაიწყება.
 *
 * ⚠ მხოლოდ ლათინური და ციფრები: დოკუმენტაცია კოდს „alpha-numeric"-ს
 * უწოდებს. `A` პრეფიქსი მცდელობის ნომერს რიგითობისგან მიჯნავს
 * (`GM26090042` + `A` + `1`), თორემ `GM260900421` ორაზროვანი იქნებოდა.
 */
export function externalOrderCode(orderNumber: string, attempt: number): string {
  const n = Math.max(1, Math.trunc(Number.isFinite(attempt) ? attempt : 1));
  return `${orderNumber}A${n}`.slice(0, MAX_EXTERNAL_CODE);
}

/** კოდი ბანკისთვის უსაფრთხოა თუ არა — მხოლოდ ლათინური, ციფრები, ≤50. */
export function isBankSafeCode(code: string): boolean {
  return /^[A-Za-z0-9]{1,50}$/.test(code);
}

/**
 * ⚠ ნედლი პასუხი იჭრება ჩაწერამდე. Firestore-ის დოკუმენტის ზღვარი 1 MB-ია,
 * ხოლო ბანკის შეცდომა შეიძლება მთელი HTML გვერდი აღმოჩნდეს. დიაგნოსტიკისთვის
 * პირველი ორი ათასი სიმბოლო ყოველთვის საკმარისია.
 */
export const MAX_EVENT_RAW = 2000;

/**
 * ჟურნალის ბოლოში ჩამატება ზღვრით.
 *
 * ⚠ ისტორია ბოლოდან იჭრება: ძველი ჩანაწერი ნაკლებად საჭიროა, ბოლო პასუხი
 * კი სწორედ ისაა, რაზეც გამართვა მიდის.
 *
 * ⚠ ზღვარი თავად Firestore-ის დოკუმენტს იცავს — მისი ლიმიტი 1 MB-ია და
 * უსასრულო მასივი შეკვეთას ერთ დღესაც წერადობის გარეშე დატოვებდა.
 */
function capped<T>(list: T[], item: T, max: number): T[] {
  return [...list, item].slice(-max);
}

/**
 * ორი პასუხი **ბაიტამდე** ერთი და იგივეა თუ არა.
 *
 * ⚠ `raw`-იც შედარებაშია განზრახ. მარტო სტატუსებზე შედარება უფრო მეტს
 * შეკუმშავდა, მაგრამ თუ ბანკი ოდესმე იმავე სტატუსით სხვა ტექსტს
 * დააბრუნებს (მაგალითად შეცდომის დეტალს), ის ჩუმად დაიკარგებოდა. ასე
 * ჩავარდნის მიმართულება უსაფრთხოა: უარეს შემთხვევაში შეკუმშვა არ
 * მოხდება და ჟურნალი ისეთივე დარჩება, როგორიც დღესაა.
 */
function sameAnswer(a: PaymentEvent, b: PaymentEvent): boolean {
  return (
    a.status === b.status &&
    a.providerStatus === b.providerStatus &&
    a.source === b.source &&
    a.note === b.note &&
    a.raw === b.raw
  );
}

/**
 * გადახდის ისტორიაში ახალი ჩანაწერი.
 *
 * ⚠ იდენტური პასუხი **ახალ ჩანაწერს არ ქმნის** — ბოლოს მრიცხველი
 * ემატება. ანუ 32 ერთნაირი შემოწმება ერთ ხაზად ჩანს: „ასე იყო 17:45-დან
 * 17:00-მდე, 32-ჯერ". არაფერი იკარგება და ზღვარიც აღარ იჭმევა.
 *
 * ⚠ `source` შედარებაშია: ადამიანის ხელით შემოწმება ცალკე ჩანაწერად
 * რჩება მაშინაც, როცა პასუხი იგივეა — ის ხომ იმის მტკიცებულებაა, რომ
 * კონკრეტულ დროს კონკრეტულმა ადამიანმა იკითხა.
 */
export function appendEvent(events: PaymentEvent[], event: PaymentEvent): PaymentEvent[] {
  const trimmed: PaymentEvent = event.raw
    ? { ...event, raw: event.raw.slice(0, MAX_EVENT_RAW) }
    : event;

  const last = events[events.length - 1];

  if (last && sameAnswer(last, trimmed)) {
    const merged: PaymentEvent = {
      ...last,
      repeats: (last.repeats ?? 1) + 1,
      lastAt: trimmed.at,
    };
    return [...events.slice(0, -1), merged];
  }

  return capped(events, trimmed, MAX_PAYMENT_EVENTS);
}

/**
 * მდგომარეობის ხელით შეცვლის ჟურნალში ახალი ჩანაწერი.
 *
 * ⚠ ნედლი ტექსტი აქ არ არის, ანუ მოსაჭრელიც არაფერია: ჩანაწერი ოთხი
 * მოკლე ველია და მისი ზომა წინასწარ ცნობილია.
 */
export function appendStatusEvent(
  events: OrderStatusEvent[],
  event: OrderStatusEvent,
): OrderStatusEvent[] {
  return capped(events, event, MAX_ORDER_STATUS_EVENTS);
}

/**
 * რედაქტირების ჟურნალში ახალი ჩანაწერი.
 *
 * ⚠ მნიშვნელობები აქვე იჭრება — იხ. `OrderEdit`.
 */
export function appendEdit(edits: OrderEdit[], edit: OrderEdit): OrderEdit[] {
  const trimmed: OrderEdit = {
    ...edit,
    from: edit.from.slice(0, MAX_EDIT_VALUE),
    to: edit.to.slice(0, MAX_EDIT_VALUE),
  };

  return capped(edits, trimmed, MAX_ORDER_EDITS);
}

/**
 * საჯარო გვერდის გასაღები: `/[locale]/orders/[publicToken]`.
 *
 * ⚠ კრიპტოგრაფიულად შემთხვევითი უნდა იყოს და არა ნომრიდან გამოთვლილი.
 * Firestore-ის წესებით `orders` ვიზიტორისთვის დახურულია, ანუ ეს ტოკენი
 * ერთადერთი ბარიერია — გამოცნობადი ნომერი ყველა შეკვეთას გააღებდა.
 */
export function newPublicToken(): string {
  return randomBytes(16).toString("hex");
}

/**
 * იდემპოტენტობის გასაღები კლიენტისგან მოდის, ანუ ნებისმიერი შეიძლება იყოს.
 * ის Firestore-ის დოკუმენტის სახელად გამოიყენება (`orderKeys/{key}`),
 * ამიტომ ფორმატი მკაცრად იზღუდება: `crypto.randomUUID()` ამ წესებში ჯდება.
 */
export function isValidIdempotencyKey(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9-]{7,63}$/.test(value);
}

/*
  ⚠ ტელეფონის წესი აქედან **გადავიდა** `lib/phone.ts`-ში (2026-09-17).
  აქ იყო `hasEnoughDigits` („მინიმუმ 9 ციფრი"), `/api/leads`-ს კი საკუთარი
  ასლი ჰქონდა — ანუ ერთსა და იმავე ველს ორი სხვადასხვა წესი იცავდა და
  არც ერთი არ ამოწმებდა, ნომერი ქართული მობილურია თუ არა. ერთი წყარო
  იმიტომ, რომ წესები ჩუმად ვერ დაშორდნენ.
*/

/** სტრიქონი მოცემულ ზღვრამდე; არა-სტრიქონზე ცარიელი. */
export function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
