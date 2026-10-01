import type { OrderStatus, PaymentMethod, PaymentStatus } from "../types/index.ts";

/**
 * შეკვეთის მდგომარეობის წესები — **Firestore-ის გარეშე**.
 *
 * ⚠ ფაილი განზრახ სუფთაა: მას ორივე მხარე კითხულობს — სერვერი
 * (`lib/change-order-status.ts`) და პანელის ღილაკები
 * (`components/admin/OrderDetail.tsx`). თუ წესები სერვერზე დარჩებოდა,
 * ეკრანი ისეთ ღილაკს დახატავდა, რომელსაც სერვერი უარყოფდა; თუ მხოლოდ
 * კლიენტზე — წესი საერთოდ არ იარსებებდა, რადგან `fetch`-ს ნებისმიერი
 * გაგზავნა შეუძლია.
 *
 * ⚠ `firebase-admin`-ის იმპორტი აქ **დაუშვებელია**: ეს მოდული პანელის
 * ბანდლში ხვდება.
 */

/**
 * დასაშვები გადასვლები.
 *
 * ⚠ თავისუფალი ჩაწერა განზრახ არ არსებობს. მდგომარეობა ფულის ისტორიაა:
 * „გაგზავნილიდან" „ახალში" დაბრუნება ან „გაუქმებულის" გაცოცხლება იმას
 * ნიშნავს, რომ ჟურნალი ცრუობს — და სწორედ ეს ჟურნალია ერთადერთი პასუხი
 * კითხვაზე „ეს ნივთი გაიგზავნა თუ არა".
 *
 * ⚠ `abandoned` აქ **მხოლოდ საბოლოოა**: მას ავტომატიკა წერს
 * (`lib/poll-payment.ts`), როცა კლიენტმა გადახდა საერთოდ არ დაიწყო და
 * რეზერვს ვადა გაუვიდა. ხელით მისი დაყენება არავის შეუძლია — ეს არ არის
 * გადაწყვეტილება, ეს დაკვირვების შედეგია.
 *
 * ⚠ `Record` და არა `switch`: ახალი მდგომარეობის დამატებისას TypeScript
 * თავად იტყვის, თუ მისი გადასვლები დაგავიწყდა.
 */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["completed"],
  completed: [],
  cancelled: [],
  abandoned: [],
};

/**
 * შეკვეთა დახურულია — გადასვლა აღარ არსებობს.
 *
 * ⚠ პასუხი `ALLOWED_TRANSITIONS`-იდან გამოდის და ცალკე სია არ იწერება:
 * ორი სია ჩუმად დაშორდებოდა და დახურული შეკვეთა უცებ რედაქტირებადი
 * გახდებოდა.
 */
export function isFinalStatus(status: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[status].length === 0;
}

/**
 * გადახდის სტატუსები, სადაც ფული რეალურად შემოვიდა ან შემოდის.
 *
 * `committed` — ხელშეკრულება ხელმოწერილია და კრედოს ავტოდელივერი თანხას
 * თავად რიცხავს; `settled` — თანხა უკვე ჩარიცხულია.
 */
const PAID_STATUSES: readonly PaymentStatus[] = ["committed", "settled"];

/** ბანკმა ფული გაგვიხადა თუ არა. კურიერთან გადახდას ბანკი არ ჰყავს. */
function bankPaid(method: PaymentMethod, status: PaymentStatus): boolean {
  return method !== "cash_on_delivery" && PAID_STATUSES.includes(status);
}

export type TransitionCheck = { ok: true } | { ok: false; reason: string };

/**
 * დასაშვებია თუ არა ეს კონკრეტული გადასვლა.
 *
 * ⚠ ორივე დამატებითი პირობა ფულზეა და არა მდგომარეობის თანმიმდევრობაზე —
 * სწორედ ისინი ვერ ეტევა ცხრილში:
 *
 * 1. **გაგზავნა გადახდის გარეშე.** ონლაინ ბარათსა და განვადებაზე ნივთის
 *    გაშვება მანამ, სანამ ბანკმა თანხა არ დაადასტურა, უბრალოდ საქონლის
 *    ჩუქებაა. კურიერთან გადახდას ეს არ ეხება: იქ ფული ნივთთან ერთად
 *    მოდის და მისი დაცდა ჩიხია.
 *
 * 2. **გაუქმება ხელმოწერილ განაცხადზე.** ჩვენი გაუქმება კრედოს განაცხადს
 *    **არ აუქმებს** — ბანკის მხარეს ხელშეკრულება ცოცხალი რჩება და თანხაც
 *    ჩაირიცხება. ორივე მხარეს გაუქმება ჯერ ბანკში უნდა გაფორმდეს, თორემ
 *    კლიენტს კრედიტი დარჩება ნივთის გარეშე. `approved` (დამტკიცებული,
 *    ჯერ ხელმოუწერელი) დაშვებულია — იქ ჯერ არაფერი მომხდარა.
 */
export function checkTransition(
  from: OrderStatus,
  to: OrderStatus,
  method: PaymentMethod,
  paymentStatus: PaymentStatus,
): TransitionCheck {
  if (!ALLOWED_TRANSITIONS[from]?.includes(to)) {
    return { ok: false, reason: `გადასვლა „${from}" → „${to}" დაუშვებელია` };
  }

  if (to === "shipped" && method !== "cash_on_delivery" && !PAID_STATUSES.includes(paymentStatus)) {
    return { ok: false, reason: "გადახდა დადასტურებული არ არის — გაგზავნა დაუშვებელია" };
  }

  if (to === "cancelled" && bankPaid(method, paymentStatus)) {
    return { ok: false, reason: "ხელშეკრულება ხელმოწერილია — გაუქმება ჯერ ბანკში უნდა გაფორმდეს" };
  }

  return { ok: true };
}

/**
 * რომელი ღილაკები უნდა დაიხატოს.
 *
 * ⚠ იმავე `checkTransition`-ზე გადის, რაზეც სერვერი — ანუ ეკრანი ისეთ
 * ნაბიჯს ვერ შემოგვთავაზებს, რომელსაც სერვერი უარყოფდა.
 */
export function allowedNextStatuses(
  from: OrderStatus,
  method: PaymentMethod,
  paymentStatus: PaymentStatus,
): OrderStatus[] {
  return ALLOWED_TRANSITIONS[from].filter(
    (to) => checkTransition(from, to, method, paymentStatus).ok,
  );
}

/**
 * ბანკის განაცხადი დასრულებულია და თანხა არ მოძრაობს.
 *
 * ⚠ `refunded` აქ არ არის: თანხა ჯერ შემოვიდა და მერე დაბრუნდა — ეს
 * ფინანსური ისტორიაა და ბუღალტერიიდან არ უნდა გაქრეს.
 */
const CLOSED_WITHOUT_MONEY: readonly PaymentStatus[] = ["declined", "cancelled", "expired"];

/**
 * შეკვეთის სამუდამოდ წაშლა დასაშვებია თუ არა. `null` — დასაშვებია,
 * სტრიქონი — მიზეზი, რატომ არა (პანელში ზუსტად ეს ჩანს).
 *
 * ⚠ **რატომ არის წაშლა შეზღუდული.** შეკვეთა ფულის ჩანაწერია. მენეჯერს,
 * რომელსაც გაყიდვის „დამალვა" შეუძლია, შეუძლია ნაღდი ფულის დამალვაც.
 * ამიტომ იშლება მხოლოდ ის, რაც არასოდეს გამხდარა გაყიდვა: სატესტო,
 * უარყოფილი, მიტოვებული შეკვეთა.
 *
 * 1. **მხოლოდ დახურული** (`cancelled`, `abandoned`). ღია შეკვეთა ჯერ
 *    უნდა გაუქმდეს — ჟურნალში დარჩება ვინ და როდის. `completed` არასოდეს
 *    იშლება: ეს ჩაბარებული გაყიდვაა.
 * 2. **ფული არ მოძრაობს.** `committed`/`settled`/`refunded` გაუქმებულ
 *    შეკვეთაზეც ფინანსური ჩანაწერია (იხ. `hasPaymentConflict`).
 * 3. **ბანკის განაცხადი დასრულებულია.** გაუქმებულ შეკვეთაზე პოლინგი
 *    გრძელდება, სანამ ბანკი საბოლოო სტატუსს არ იტყვის. თუ კლიენტი
 *    გაუქმების შემდეგ მოაწერს ხელს, სწორედ ეს შეკვეთა ამჩნევს შეუსაბამობას.
 *    წაშლილი შეკვეთა ვერაფერს შეამჩნევს — თანხა ჩაირიცხება, ჩანაწერი კი
 *    აღარ იარსებებს.
 * 4. **მარაგი დაბრუნებულია.** სხვაგვარად წაშლა მარაგს სამუდამოდ
 *    დაიჭერდა — დაბრუნება შეკვეთიდან ხდება.
 */
export function orderDeleteBlock(order: {
  orderStatus: OrderStatus;
  method: PaymentMethod;
  paymentStatus: PaymentStatus;
  stockState?: string;
}): string | null {
  if (order.orderStatus !== "cancelled" && order.orderStatus !== "abandoned") {
    return order.orderStatus === "completed"
      ? "დასრულებული შეკვეთა გაყიდვაა და არ იშლება."
      : "იშლება მხოლოდ გაუქმებული ან მიტოვებული შეკვეთა. ჯერ გააუქმე.";
  }

  if (["committed", "settled", "refunded"].includes(order.paymentStatus)) {
    return "ბანკმა თანხა დაადასტურა — ეს ფინანსური ჩანაწერია და არ იშლება.";
  }

  if (order.method !== "cash_on_delivery" && !CLOSED_WITHOUT_MONEY.includes(order.paymentStatus)) {
    return "ბანკში განაცხადი ჯერ დასრულებული არ არის — წაშლა შესაძლებელი იქნება, როცა ბანკი საბოლოო პასუხს გასცემს.";
  }

  if (order.stockState === "reserved" || order.stockState === "committed") {
    return "მარაგი ჯერ არ დაბრუნებულა — წაშლა მას სამუდამოდ დაიჭერდა.";
  }

  return null;
}

/**
 * მოთხოვნის სხეულიდან მოსული მნიშვნელობა მართლა მდგომარეობაა თუ არა.
 *
 * ⚠ სია `ALLOWED_TRANSITIONS`-იდან მოდის და ცალკე არ მეორდება: ორი სია
 * ჩუმად დაშორდებოდა და ახალი მდგომარეობა API-ზე უცნობი დარჩებოდა.
 */
export function isOrderStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === "string" && Object.prototype.hasOwnProperty.call(ALLOWED_TRANSITIONS, value)
  );
}

/**
 * საქონლის გაგზავნა შეიძლება თუ არა — პანელის მთავარი ჩანართი.
 *
 * ⚠ კრედოში ხელშეკრულების ხელმოწერა (`DOCUMENT_ASSIGNED` → `committed`)
 * ნიშნავს, რომ მაღაზიამ ნივთი უნდა გააგზავნოს. სწორედ ეს ერთადერთი
 * მდგომარეობაა, სადაც დაგვიანება პირდაპირ გაყიდვას აზარალებს — ამიტომ
 * სიის პირველი ჩანართიც ამაზეა აწყობილი.
 *
 * ⚠ თანხის ჩარიცხვა ავტომატურია: ბანკმა დაადასტურა (2026-09-17), რომ
 * ავტოდელივერი ჩართულია და კაბინეტში ხელით მონიშვნა საჭირო არ არის.
 *
 * ⚠ **`settled`-იც ითვლება და არა მხოლოდ `committed`** (2026-09-21).
 * პოლინგი ბანკს ყოველ 30 წუთში ეკითხება, ავტოდელივერი კი ხელმოწერისთანავე
 * რთავს გადარიცხვას — ანუ ორ შემოწმებას შორის სტატუსმა 12-ს შეიძლება
 * გვერდი აუაროს და პირდაპირ 5 (`CLOSED_SUCCESSFULLY`) დაგვხვდეს.
 * მანამდე ასეთი შეკვეთა „გასაგზავნში" **საერთოდ არ ჩნდებოდა**: ფული
 * შემოსული იყო, ყვითელი ბანერი არ ენთებოდა და წითელიც არა
 * (`hasPaymentConflict` მხოლოდ დახურულ შეკვეთებს იჭერს) — ნივთი კი
 * უნდა გაიგზავნოს.
 *
 * ⚠ `shipped` და `completed` აქ არ ხვდება, ანუ გაგზავნის შემდეგ შეკვეთა
 * ჩანართიდან თავისით გადის.
 *
 * ⚠ ფუნქცია `lib/admin-labels.ts`-იდან აქ გადმოვიდა: იქ `@/` მინიშნების
 * გამო მას `node --test` ვერ სწვდებოდა და სწორედ ამიტომ დარჩა ხვრელი
 * დაუჭერელი. აქ ის თავის დაწყვილებულ წესთან დგას.
 */
export function needsDispatch(paymentStatus: PaymentStatus, orderStatus: OrderStatus): boolean {
  if (paymentStatus !== "committed" && paymentStatus !== "settled") return false;
  return orderStatus === "new" || orderStatus === "confirmed";
}

/**
 * ბანკმა ფული დაადასტურა, შეკვეთა კი დახურულია.
 *
 * ⚠ **რატომ არსებობს ეს საერთოდ.** გაუქმება დაშვებულია `approved`-ზე
 * (ბანკმა დაამტკიცა, კლიენტს ჯერ ხელი არ მოუწერია), პოლინგი კი
 * გრძელდება. თუ კლიენტი გაუქმების **შემდეგ** მოაწერს ხელს, გამოდის:
 * თანხა ჩაირიცხება, მარაგი კი უკვე დაბრუნებულია და შეკვეთა დახურულია —
 * ანუ ფული შემოვიდა და ნივთს არავინ გააგზავნის. `needsDispatch` ასეთ
 * შეკვეთას ვერ დაიჭერს: ის მხოლოდ „ახალს" და „დადასტურებულს" უყურებს.
 *
 * ⚠ **რატომ არ ხტუნაობს ტყუილად.** პირობა ორივე მხრიდან ვიწროა:
 * ჩვეულებრივი ავტომატური გაუქმება `declined`-ს ან `expired`-ს იძლევა,
 * ბანკის მხრიდან გაუქმება `cancelled`-ს, თანხის დაბრუნება `refunded`-ს —
 * არც ერთი მათგანი „ფულიანი" არ არის და ბანერი არ ჩნდება. ანუ ის
 * თავისით ქრება, როგორც კი ბანკის სტატუსი მოგვარებას ასახავს.
 *
 * ⚠ `cash_on_delivery` ცალკე არ გამოირიცხება განზრახ: დღეს იქ
 * `committed` არავინ წერს, მაგრამ თუ ოდესმე კურიერის მიერ აღებული ფული
 * ასე აღინიშნება, გაუქმებულ შეკვეთაზე ეს ზუსტად იგივე პრობლემა იქნება.
 *
 * @param ackedStatus რომელ გადახდის სტატუსზე დახურა მენეჯერმა ბანერი
 */
export function hasPaymentConflict(
  paymentStatus: PaymentStatus,
  orderStatus: OrderStatus,
  ackedStatus?: PaymentStatus | null,
): boolean {
  const moneyIsReal = paymentStatus === "committed" || paymentStatus === "settled";
  const orderIsClosed = orderStatus === "cancelled" || orderStatus === "abandoned";

  if (!moneyIsReal || !orderIsClosed) return false;

  /*
    ⚠ დათანხმება მხოლოდ **იმ** სტატუსს ფარავს, რომელზეც დაიდო. სტატუსის
    შემდგომი შეცვლა ახალი ფაქტია და ბანერს ისევ ხსნის — იხ.
    `PaymentConflictAck`.
  */
  return ackedStatus !== paymentStatus;
}

/**
 * ბანკს ამ განაცხადის ჩანაწერი **არ აქვს**.
 *
 * ⚠ რატომ არის ეს ცალკე კითხვა და არა სტატუსი: კრედოს სტატუსის API
 * უცნობ კოდზე `404 no data`-ს აბრუნებს, ჩვენი პროვაიდერი კი მას
 * `pending`-ად თარგმნის (`lib/payments/credo/index.ts`) — რადგან უარი ეს
 * არ არის და მარაგი არ უნდა დაბრუნდეს. მაგრამ ეკრანზე `pending` ნიშნავს
 * „მიმდინარეობს განხილვა", და ეს **ტყუილია**: ბანკს განსახილველი
 * არაფერი აქვს.
 *
 * ⚠ ეს არ არის თეორია. `GM26090001`-ზე 2026-09-17/18-ს 32-ვე შემოწმებამ
 * `404 no data` დააბრუნა და ერთი დღე-ღამე როგორც პანელში, ისე **მყიდველის
 * საჯარო გვერდზე** ეწერა „მიმდინარეობს განხილვა". რეალურად კლიენტი
 * ბანკამდე არ მისულა.
 *
 * ⚠ ახალი სტატუსი განზრახ არ დაემატა: `PaymentStatus` ფულის გზაზეა
 * (საბოლოო სტატუსების სია, გადასვლები, მარაგის წესები) და ერთი ეკრანული
 * ტექსტისთვის მისი გაფართოება ბევრად მეტ რისკს ნიშნავდა. საჭირო
 * მონაცემი ისედაც გვაქვს: `providerStatus` ბანკის ნედლი კოდია და მას
 * მხოლოდ მაშინ ვწერთ, როცა ბანკმა მართლა დააბრუნა.
 *
 * ⚠ კურიერთან გადახდას ბანკი არ ჰყავს — იქ ეს კითხვა აზრს კარგავს.
 */
export function bankHasNoRecord(
  method: PaymentMethod,
  status: PaymentStatus,
  providerStatus?: string | number | null,
): boolean {
  if (method === "cash_on_delivery") return false;
  return status === "pending" && (providerStatus === null || providerStatus === undefined);
}
