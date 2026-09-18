import { type Firestore } from "firebase-admin/firestore";
import { amountsDiffer } from "./money.ts";
import { appendEvent } from "./orders.ts";
import { TERMINAL_PAYMENT_STATUSES } from "../types/index.ts";
import type {
  Order,
  OrderItem,
  OrderStockState,
  PaymentEvent,
  PaymentEventSource,
  PaymentStatus,
  ProviderStatusResult,
  StockReleaseReason,
} from "../types/index.ts";
import type { ProviderPicker } from "./start-payment.ts";

/**
 * გადახდის სტატუსის შემოწმება და მარაგის დაბრუნება.
 *
 * ⚠ ეს ფენა იმიტომ არსებობს, რომ **კრედოს webhook არ აქვს**. ბანკი არაფერს
 * გვატყობინებს: შეკვეთის ბედი მხოლოდ იმით ირკვევა, რომ ჩვენ ვკითხულობთ.
 *
 * ⚠ ქსელური ზარი ტრანზაქციის გარეთაა — ზუსტად იმავე მიზეზით, რაც
 * `lib/start-payment.ts`-შია აღწერილი: ტრანზაქცია კონფლიქტისას სხეულს
 * იმეორებს და ბანკს ზედმეტ მოთხოვნებს დავაყრიდით.
 *
 * ⚠ `db` და პროვაიდერი პარამეტრებია, რომ ტესტმა ემულატორი და ჩანაცვლებული
 * პროვაიდერი გადასცეს. `server-only` აქ არ არის — Node-ში ის შეცდომას
 * აგდებს და ტესტი ვერ ჩაიტვირთებოდა.
 */

/** დოკუმენტაცია სტატუსის შემოწმებამდე 30 წუთს ითხოვს ინიციაციიდან. */
export const POLL_INTERVAL_MS = 30 * 60_000;

/** ერთ გაშვებაზე დამუშავებული შეკვეთების ზღვარი — კვოტის დასაცავად. */
export const POLL_BATCH = 20;

function isTerminal(status: PaymentStatus): boolean {
  return (TERMINAL_PAYMENT_STATUSES as readonly string[]).includes(status);
}

/** ამ სტატუსებზე მარაგი უკან ბრუნდება. */
function releasesStock(status: PaymentStatus): boolean {
  return status === "declined" || status === "cancelled" || status === "expired";
}

/** ამ სტატუსებზე მარაგი საბოლოოდ ჩამოიჭრება და ვადა აღარ აქვს. */
function commitsStock(status: PaymentStatus): boolean {
  return status === "committed" || status === "settled";
}

function readOrder(snap: FirebaseFirestore.DocumentSnapshot): Order | null {
  if (!snap.exists) return null;
  return { id: snap.id, ...(snap.data() as Omit<Order, "id">) } as Order;
}

/**
 * ტრანზაქციაში წაკითხული პროდუქტები, რომლებსაც მარაგი უნდა დაუბრუნდეს.
 *
 * ⚠ რატომ ორი ფუნქცია და არა ერთი: Firestore-ის ტრანზაქცია ყველა წაკითხვას
 * ჩაწერამდე ითხოვს. ერთი ფუნქცია, რომელიც კითხულობს და მერე წერს,
 * გამომძახებელს ამ წესის დარღვევაში ჩააგდებდა — მას ხომ შუაში კიდევ
 * აქვს ჩასაწერი. ამიტომ ფაზები ცხადადაა გაყოფილი.
 */
export type StockRelease = {
  refs: FirebaseFirestore.DocumentReference[];
  snaps: FirebaseFirestore.DocumentSnapshot[];
  items: OrderItem[];
};

/**
 * მარაგის დასაბრუნებელი პროდუქტების წაკითხვა — **ტრანზაქციის წაკითხვის ფაზა**.
 *
 * @param from რომელი მდგომარეობიდან ითვლება მარაგი დასაბრუნებლად.
 *
 * ⚠ პარამეტრი იმიტომ არსებობს, რომ ორ გზას სხვადასხვა პასუხი აქვს:
 *
 * • ავტომატიკა (`applyStatus`) მხოლოდ `reserved`-ს ეხება — ბანკის უარი
 *   ჩამოჭრილ მარაგს არ უნდა ეხებოდეს, თორემ ერთი და იგივე ნივთი ორჯერ
 *   დაბრუნდებოდა;
 * • ხელით გაუქმება (`lib/change-order-status.ts`) `committed`-საც ითვლის:
 *   კურიერთან გადახდაზე მარაგი **შექმნისთანავე** ჩამოიჭრება
 *   (`lib/create-order.ts`), ანუ `reserved` მდგომარეობა იქ საერთოდ არ
 *   არსებობს. მხოლოდ `reserved`-ზე დაყრდნობა ასეთ შეკვეთაზე მარაგს
 *   ჩუმად დაკარგავდა.
 *
 * @returns `null`, თუ დასაბრუნებელი არაფერია
 */
export async function readStockForRelease(
  t: FirebaseFirestore.Transaction,
  db: Firestore,
  order: Order,
  from: readonly OrderStockState[],
): Promise<StockRelease | null> {
  if (!order.stock?.state || !from.includes(order.stock.state)) return null;

  const items = Array.isArray(order.items) ? order.items : [];
  const refs = items.map((i) => db.collection("products").doc(i.productId));
  const snaps = refs.length > 0 ? await t.getAll(...refs) : [];

  return { refs, snaps, items };
}

/**
 * მარაგის დაბრუნება — **ტრანზაქციის ჩაწერის ფაზა**.
 *
 * ⚠ `stockQty`-ს არმქონე პროდუქტი ჩუმად გამოტოვებულია: ველი
 * არასავალდებულოა (`Product.stockQty`) და მისი არარსებობა „მარაგს არ
 * ვაკონტროლებთ"-ს ნიშნავს და არა ნულს. `undefined + qty` აქ `NaN`-ს
 * ჩაწერდა და პროდუქტი კატალოგიდან სამუდამოდ გაქრებოდა.
 *
 * @param update შეკვეთის დოკუმენტის განახლება, რომელსაც მარაგის ველები დაემატება
 */
export function applyStockRelease(
  t: FirebaseFirestore.Transaction,
  release: StockRelease,
  update: Record<string, unknown>,
  reason: StockReleaseReason,
  now: number,
): void {
  for (const [index, item] of release.items.entries()) {
    const data = release.snaps[index]?.data();
    if (typeof data?.stockQty !== "number") continue;
    t.update(release.refs[index], { stockQty: Math.trunc(data.stockQty) + item.qty });
  }

  update["stock.state"] = "released";
  update["stock.reservedUntil"] = null;
  update["stock.changedAt"] = now;
  update["stock.releaseReason"] = reason;
}

export type PollOutcome =
  | { kind: "updated"; from: PaymentStatus; to: PaymentStatus; providerStatus: string | number | null }
  | { kind: "unchanged"; status: PaymentStatus }
  | { kind: "skipped"; reason: string }
  | { kind: "failed"; message: string };

/**
 * ერთი შეკვეთის სტატუსის შემოწმება ბანკთან და შედეგის ჩაწერა.
 *
 * @param source ვინ გამოიძახა — `cron` თუ `admin`. ისტორიაში ესეც იწერება.
 */
export async function pollOrder(
  db: Firestore,
  orderId: string,
  pick: ProviderPicker,
  source: PaymentEventSource = "cron",
  now: number = Date.now(),
): Promise<PollOutcome> {
  const ref = db.collection("orders").doc(orderId);
  const order = readOrder(await ref.get());

  if (!order) return { kind: "skipped", reason: "შეკვეთა ვერ მოიძებნა" };
  if (order.payment.method === "cash_on_delivery") {
    return { kind: "skipped", reason: "გარე გადახდა არ არსებობს" };
  }
  /*
    ⚠ დასრულებულ გადახდას ავტომატიკა აღარ ამოწმებს, **ადამიანი კი — კი**.

    2026-09-18-მდე აქ პირობა უპირობო იყო და შედეგად ვადაგასულ შეკვეთაზე
    ბანკს ვერავინ ეკითხებოდა: არც cron (`pollNextAt: null`) და არც
    პანელის ღილაკი — ის „გამოტოვებულია: გადახდა უკვე დასრულებულია"-ს
    აბრუნებდა. ეს ბრმა წერტილი იყო: ჩვენი 24-საათიანი ვადა **ჩვენი**
    გამოგონებაა და არა ბანკის. თუ კლიენტი ძველ ბმულს გახსნის (SMS-ში ან
    ბრაუზერის ისტორიაში აქვს) და განვადებას დაასრულებს, თანხა შემოვა —
    მარაგი კი უკვე დაბრუნებულია და შეკვეთა დახურული.

    ⚠ ეს კვოტას არ ემუქრება: ერთი ზარი ერთ ცხად ადამიანურ ქმედებაზე.
    ავტომატური გზა უცვლელია.
  */
  if (isTerminal(order.payment.status) && source !== "admin") {
    return { kind: "skipped", reason: "გადახდა უკვე დასრულებულია" };
  }
  if (!order.payment.externalOrderCode) {
    return { kind: "skipped", reason: "ბანკის კოდი არ აქვს" };
  }

  const provider = pick(order);
  if (!provider) return { kind: "skipped", reason: "პროვაიდერი მიუწვდომელია" };

  let result: ProviderStatusResult;
  try {
    result = await provider.fetchStatus(order);
  } catch (err) {
    const message = err instanceof Error ? err.message : "უცნობი შეცდომა";
    console.error("[poll] სტატუსი ვერ წაიკითხა", { orderId, message });
    return { kind: "failed", message };
  }

  return applyStatus(db, orderId, result, source, now);
}

/**
 * ბანკის პასუხის გამოყენება შეკვეთაზე.
 *
 * გამოყოფილია, რომ ადმინის ღილაკმაც და cron-მაც ერთი და იგივე გადასვლები
 * გამოიყენონ — ორი ასლი იმას ნიშნავდა, რომ პანელიდან შემოწმებას მარაგი
 * სხვანაირად დაებრუნებინა, ვიდრე ავტომატიკას.
 */
export async function applyStatus(
  db: Firestore,
  orderId: string,
  result: ProviderStatusResult,
  source: PaymentEventSource,
  now: number,
): Promise<PollOutcome> {
  const ref = db.collection("orders").doc(orderId);

  return db.runTransaction(async (t) => {
    const order = readOrder(await t.get(ref));
    if (!order) return { kind: "skipped" as const, reason: "შეკვეთა ვერ მოიძებნა" };

    const from = order.payment.status;

    /*
      ⚠ **„ბანკს ჩანაწერი არ აქვს" სტატუსს უკან ვერ წევს.**

      `404 no data` ჩვენს კოდში `pending`-ად ითარგმნება — ეს ჩვენი
      ნაგულისხმევია და არა ბანკის პასუხი (იხ. `lib/payments/credo/index.ts`).
      ჩვეულებრივ ეს უვნებელია, რადგან ასეთი შეკვეთა ისედაც `pending`-ია.
      მაგრამ როცა ადამიანი **ვადაგასულ** შეკვეთას ამოწმებს, იგივე პასუხი
      `expired`-ს `pending`-ად გადააქცევდა: მკვდარი შეკვეთა გაცოცხლდებოდა,
      პოლინგი თავიდან დაიწყებდა და მყიდველის გვერდზეც ისევ „მიმდინარეობს
      განხილვა" გამოჩნდებოდა.

      ⚠ სინთეზური „ვადა გავიდა" (`releaseExpiredReservations`) ამ პირობაში
      არ ხვდება: მისი `status` `expired`-ია და არა `pending`.
    */
    const noBankRecord = result.providerStatus === null && result.status === "pending";
    const to = noBankRecord ? from : result.status;

    /*
      ⚠ პროდუქტების წაკითხვა ჩაწერამდე — Firestore-ის ტრანზაქციის მკაცრი
      წესი. ამიტომ გადაწყვეტილება „ვაბრუნებთ თუ არა მარაგს" აქამდე უნდა
      იყოს მიღებული და არა შემდეგ.
    */
    const release = releasesStock(to) ? await readStockForRelease(t, db, order, ["reserved"]) : null;

    /*
      ⚠ თანხის შედარება ბანკის ციფრთან.

      `info.Amount` დოკუმენტაციაში არ არსებობს — ცოცხალ პასუხში აღმოჩნდა
      (2026-09-17). ეს ერთადერთი გზაა, რომ payload-ის სემანტიკის რეგრესია
      **საქონლის გაგზავნამდე** დაიჭირო: თუ ვინმე ოდესმე `price`-ის
      გამოთვლას შეცვლის, ბანკი სხვა თანხას დაარეგისტრირებდა და შეუსაბამობა
      მხოლოდ ბუღალტერიაზე გამოჩნდებოდა — თვეების შემდეგ.

      ⚠ ველის არარსებობა ხარვეზი არ არის: ის დოკუმენტირებული არ არის და
      ბანკს ნებისმიერ დღეს შეუძლია მისი მოხსნა. `null` უბრალოდ ნიშნავს,
      რომ შედარება ამჯერად ვერ მოხერხდა.
    */
    const providerAmount = result.providerAmount ?? null;
    const mismatch =
      providerAmount !== null && amountsDiffer(providerAmount, order.subtotal ?? 0);

    const notes = [
      from === to ? "" : `${from} → ${to}`,
      mismatch
        ? `⚠ თანხა არ ემთხვევა: ბანკში ${providerAmount} ₾, ჩვენთან ${order.subtotal} ₾`
        : "",
    ].filter(Boolean);

    const event: PaymentEvent = {
      at: now,
      status: to,
      ...(result.providerStatus !== null ? { providerStatus: result.providerStatus } : {}),
      source,
      raw: result.raw,
      ...(notes.length > 0 ? { note: notes.join(" · ") } : {}),
    };

    const update: Record<string, unknown> = {
      "payment.status": to,
      "payment.checkedAt": now,
      "payment.events": appendEvent(order.payment.events ?? [], event),
      updatedAt: now,
    };

    if (providerAmount !== null) update["payment.providerAmount"] = providerAmount;

    if (mismatch) {
      console.error("[poll] ბანკის თანხა არ ემთხვევა", {
        orderId,
        bank: providerAmount,
        ours: order.subtotal,
      });
    }

    /*
      ⚠ `providerStatus` მხოლოდ მაშინ იწერება, როცა ბანკმა კოდი დააბრუნა.
      `404 no data` (კლიენტს ბმული არ გაუხსნია) `null`-ს იძლევა და ძველი
      კოდის გადაწერა ბანკის ერთჯერადმა შეფერხებამაც შეიძლება გამოიწვიოს —
      ანუ დავკარგავდით ინფორმაციას იმის შესახებ, რომ განაცხადი არსებობს.
    */
    if (result.providerStatus !== null) {
      update["payment.providerStatus"] = result.providerStatus;

      /*
        ⚠ ბანკს განაცხადი უკვე აქვს, ანუ რეზერვს ვადა აღარ სჭირდება.
        განხილვა დღეებს გრძელდება (ფილიალი, ვიდეო-მონიტორინგი) და 24
        საათში „მიტოვებულად" გამოცხადება ცოცხალ განაცხადს გააუქმებდა.
        `reservedUntil: null` სწორედ ამას ნიშნავს: მარაგი დაკავებულია,
        მაგრამ ვადით არა.
      */
      if (order.stock?.state === "reserved" && order.stock.reservedUntil !== null) {
        update["stock.reservedUntil"] = null;
      }
    }

    update["payment.pollNextAt"] = isTerminal(to) ? null : now + POLL_INTERVAL_MS;

    if (release) {
      applyStockRelease(
        t,
        release,
        update,
        to === "declined" ? "declined" : to === "expired" ? "expired" : "cancelled",
        now,
      );

      /*
        უარყოფილი ან გაუქმებული გადახდა შეკვეთასაც ხურავს — მენეჯერს ცალკე
        მოქმედება არ უნდა დასჭირდეს, თორემ პანელში „ახალი" შეკვეთები
        დაგროვდებოდა, რომლებზეც აღარაფერია გასაკეთებელი.

        ⚠ `expired` ცალკე მდგომარეობაა და არა „გაუქმებული": აქ არავის
        არაფერი გაუუქმებია — კლიენტმა გადახდა საერთოდ არ დაიწყო. ეს
        განსხვავება ანალიტიკაში ჩანს: მიტოვებული კალათა და ბანკის უარი
        სულ სხვადასხვა პრობლემაა.
      */
      update["orderStatus"] = to === "expired" ? "abandoned" : "cancelled";
    }

    if (commitsStock(to) && order.stock?.state === "reserved") {
      update["stock.state"] = "committed";
      update["stock.reservedUntil"] = null;
      update["stock.changedAt"] = now;
    }

    t.update(ref, update);

    return from === to
      ? { kind: "unchanged" as const, status: to }
      : { kind: "updated" as const, from, to, providerStatus: result.providerStatus };
  });
}

/**
 * ვადაგასული რეზერვის გათავისუფლება.
 *
 * ⚠ ეს **მხოლოდ** იმ შეკვეთებს ეხება, რომლებსაც ბანკის მხარეს ჩანაწერი არ
 * აქვთ — ანუ კლიენტმა გადამისამართების ბმული საერთოდ არ გახსნა. ასეთი
 * შეკვეთის სტატუსი სამუდამოდ `no data` რჩება: არც უარი მოვა, არც გაუქმება,
 * და მარაგი უვადოდ დაკავებული დარჩებოდა.
 *
 * ⚠ განხილვაში მყოფი განაცხადი აქ **ვერ მოხვდება**: პირველივე პოლინგი,
 * რომელიც ბანკისგან კოდს მიიღებს, `reservedUntil`-ს ანულებს (იხ.
 * `applyStatus`), ხოლო მოთხოვნა მხოლოდ დადებით მნიშვნელობებს ეძებს.
 */
export async function releaseExpiredReservations(
  db: Firestore,
  now: number = Date.now(),
  limit: number = POLL_BATCH,
): Promise<string[]> {
  /*
    ⚠ ორმაგი დიაპაზონი ერთსა და იმავე ველზე: `> 0` ანულებულებს ჭრის,
    `<= now` კი ვადაგასულებს ტოვებს. ერთი ველი ნიშნავს, რომ კომპოზიტური
    ინდექსი არ გვჭირდება — ეს პროექტისთვის მნიშვნელოვანია, რადგან
    ინდექსების მართვა ცალკე სამუშაოა.
  */
  const snap = await db
    .collection("orders")
    .where("stock.reservedUntil", ">", 0)
    .where("stock.reservedUntil", "<=", now)
    .orderBy("stock.reservedUntil")
    .limit(limit)
    .get();

  const released: string[] = [];

  for (const doc of snap.docs) {
    const outcome = await applyStatus(
      db,
      doc.id,
      {
        status: "expired",
        providerStatus: null,
        raw: "",
      },
      "cron",
      now,
    );

    if (outcome.kind === "updated") released.push(doc.id);
  }

  return released;
}

/** შესამოწმებლად რიგში მდგარი შეკვეთები. */
export async function findOrdersToPoll(
  db: Firestore,
  now: number = Date.now(),
  limit: number = POLL_BATCH,
): Promise<string[]> {
  /*
    ⚠ `pollNextAt: null` დასრულებულ გადახდას ნიშნავს. Firestore-ში `null`
    რიცხვებზე ადრე ლაგდება, ანუ მარტო `<= now` მათაც წამოიღებდა და ლიმიტის
    ფანჯარას სამუდამოდ დაიკავებდნენ. `> 0` სწორედ ამას ჭრის.
  */
  const snap = await db
    .collection("orders")
    .where("payment.pollNextAt", ">", 0)
    .where("payment.pollNextAt", "<=", now)
    .orderBy("payment.pollNextAt")
    .limit(limit)
    .get();

  return snap.docs.map((d) => d.id);
}

export type PollRunSummary = {
  expired: number;
  checked: number;
  updated: number;
  failed: number;
};

/** cron-ის სხეული: ჯერ ვადაგასულები, მერე შესამოწმებლები. */
export async function runPaymentPoll(
  db: Firestore,
  pick: ProviderPicker,
  now: number = Date.now(),
  limit: number = POLL_BATCH,
): Promise<PollRunSummary> {
  const expired = await releaseExpiredReservations(db, now, limit);

  const ids = await findOrdersToPoll(db, now, limit);
  let updated = 0;
  let failed = 0;

  for (const id of ids) {
    const outcome = await pollOrder(db, id, pick, "cron", now);
    if (outcome.kind === "updated") updated++;
    if (outcome.kind === "failed") failed++;
  }

  return { expired: expired.length, checked: ids.length, updated, failed };
}
