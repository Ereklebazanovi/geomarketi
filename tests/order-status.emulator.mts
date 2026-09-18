/**
 * მდგომარეობის ხელით შეცვლა — ემულატორზე.
 *
 * გაშვება:  npm run test:emulator
 *
 * ⚠ ბანკს არც ერთი ზარი არ მიდის: `changeOrderStatus` საერთოდ არ იცნობს
 * პროვაიდერს — ის მხოლოდ იმას კითხულობს, რა წერია შეკვეთაზე.
 *
 * ⚠ მთავარი, რასაც ეს ფაილი იცავს: **უარყოფილმა გადასვლამ არაფერი არ
 * უნდა ჩაწეროს**. ნახევრად შესრულებული ცვლილება (სტატუსი შეიცვალა,
 * მარაგი არა) ინვენტარიზაციას ისე დააზიანებდა, რომ მიზეზი ვეღარ
 * მოიძებნებოდა.
 */

import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { ackPaymentConflict } from "../lib/ack-payment-conflict.ts";
import { changeOrderStatus } from "../lib/change-order-status.ts";
import { editOrder } from "../lib/edit-order.ts";
import { hasPaymentConflict } from "../lib/order-status.ts";
import { applyStatus, pollOrder } from "../lib/poll-payment.ts";
import {
  MAX_ADMIN_NOTE,
  MAX_DELIVERY_FEE,
  MAX_EDIT_VALUE,
} from "../types/index.ts";
import type {
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
  ProviderStatusResult,
} from "../types/index.ts";

const PROJECT_ID = "demo-geomarti";
const HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const NOW = new Date(2026, 8, 18, 12, 0, 0).getTime();
const UID = "admin-uid-1";

/** საწყისი მარაგი და შეკვეთის რაოდენობა — დაბრუნებაზე 3 + 2 = 5 უნდა იყოს */
const STOCK = 3;
const QTY = 2;

let app: App;
let db: Firestore;

async function wipe() {
  const res = await fetch(
    `http://${HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  if (!res.ok) throw new Error(`ემულატორის გასუფთავება ჩავარდა: ${res.status}`);
}

type OrderOptions = {
  orderStatus?: OrderStatus;
  method?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  stockState?: "reserved" | "committed" | "released";
};

async function makeOrder(options: OrderOptions = {}): Promise<string> {
  const productId = `p-${randomUUID().slice(0, 8)}`;

  await db.collection("products").doc(productId).set({
    slug: productId,
    categoryId: "teknika",
    title: { ka: "ნივთი", en: "Item", ru: "Товар" },
    price: 60,
    stockQty: STOCK,
    isActive: true,
    images: [],
  });

  const ref = db.collection("orders").doc();
  await ref.set({
    orderNumber: "GM26090042",
    publicToken: "t".repeat(32),
    idempotencyKey: randomUUID(),
    items: [
      {
        productId,
        slug: productId,
        sku: "",
        title: { ka: "ნივთი", en: "Item", ru: "Товар" },
        categoryId: "teknika",
        purchaseMode: "cart",
        unitPrice: 60,
        qty: QTY,
        lineTotal: 60 * QTY,
        imageUrl: "",
      },
    ],
    customer: {
      name: "გიორგი",
      phone: "555123456",
      locale: "ka",
      termsVersion: "x",
      termsAcceptedAt: NOW,
    },
    delivery: { region: "tbilisi", city: "თბილისი", address: "ჭავჭავაძის 1" },
    subtotal: 60 * QTY,
    deliveryFee: 0,
    deliveryFeePending: true,
    total: 60 * QTY,
    orderStatus: options.orderStatus ?? "new",
    payment: {
      method: options.method ?? "installment",
      providerId: "credo",
      status: options.paymentStatus ?? "pending",
      externalOrderCode: "GM26090042A1",
      providerStatus: null,
      redirectUrl: "https://bank.test/x",
      feeRate: 0.03,
      checkedAt: null,
      pollNextAt: NOW + 1000,
      attempts: [],
      events: [],
    },
    stock: {
      state: options.stockState ?? "reserved",
      reservedUntil: options.stockState === "reserved" ? NOW + 3_600_000 : null,
      changedAt: NOW,
    },
    createdAt: NOW,
    updatedAt: NOW,
  });

  return ref.id;
}

async function read(orderId: string): Promise<Order> {
  const snap = await db.collection("orders").doc(orderId).get();
  return { id: snap.id, ...(snap.data() as Omit<Order, "id">) } as Order;
}

async function stockOf(orderId: string): Promise<number> {
  const order = await read(orderId);
  const snap = await db.collection("products").doc(order.items[0].productId).get();
  return snap.data()?.stockQty as number;
}

before(() => {
  process.env.FIRESTORE_EMULATOR_HOST = HOST;
  app = initializeApp({ projectId: PROJECT_ID }, `status-${randomUUID()}`);
  db = getFirestore(app);
});

after(async () => {
  await deleteApp(app);
});

beforeEach(async () => {
  await wipe();
});

// ────────────────────────────────────────────────────────────

test("დაშვებული გადასვლა გადის და ჟურნალში ავტორს ტოვებს", async () => {
  const orderId = await makeOrder();

  const outcome = await changeOrderStatus(db, orderId, "confirmed", UID, NOW);
  assert.deepEqual(outcome, {
    kind: "changed",
    from: "new",
    to: "confirmed",
    stockReleased: false,
  });

  const order = await read(orderId);
  assert.equal(order.orderStatus, "confirmed");
  assert.equal(order.updatedAt, NOW);

  assert.deepEqual(order.statusHistory, [
    { at: NOW, from: "new", to: "confirmed", by: UID },
  ]);

  // დადასტურება მარაგს არ ეხება
  assert.equal(order.stock.state, "reserved");
  assert.equal(await stockOf(orderId), STOCK);
});

test("აკრძალული გადასვლა უარყოფილია და არაფერს წერს", async () => {
  /*
    ⚠ „ახალი → გაგზავნილი" ცხრილში საერთოდ არ არსებობს: დადასტურების
    საფეხურის გამოტოვება იმას ნიშნავს, რომ შეკვეთა არავის უნახავს.
  */
  const orderId = await makeOrder();

  const outcome = await changeOrderStatus(db, orderId, "shipped", UID, NOW + 1000);
  assert.equal(outcome.kind, "rejected");

  const order = await read(orderId);
  assert.equal(order.orderStatus, "new", "მდგომარეობა არ შეცვლილა");
  assert.equal(order.statusHistory, undefined, "ჟურნალში ცრუ ჩანაწერი არ გაჩენილა");
  assert.equal(order.updatedAt, NOW, "დოკუმენტს ხელი არ ხლებია");
});

test("გაგზავნა დაუდასტურებელ განვადებაზე უარყოფილია", async () => {
  /*
    ⚠ ეს ის შემთხვევაა, სადაც შეცდომა პირდაპირ ფულია: ბანკმა კრედიტი
    დაამტკიცა, მაგრამ კლიენტს ხელი ჯერ არ მოუწერია (`approved`). ნივთის
    გაშვება აქ საქონლის ჩუქებაა.
  */
  const orderId = await makeOrder({ orderStatus: "confirmed", paymentStatus: "approved" });

  const outcome = await changeOrderStatus(db, orderId, "shipped", UID, NOW + 1000);
  assert.equal(outcome.kind, "rejected");
  assert.equal((await read(orderId)).orderStatus, "confirmed");
});

test("ხელმოწერის შემდეგ გაგზავნა იხსნება", async () => {
  const orderId = await makeOrder({
    orderStatus: "confirmed",
    paymentStatus: "committed",
    stockState: "committed",
  });

  const outcome = await changeOrderStatus(db, orderId, "shipped", UID, NOW + 1000);
  assert.equal(outcome.kind, "changed");

  const order = await read(orderId);
  assert.equal(order.orderStatus, "shipped");

  // გაგზავნა მარაგს არ აბრუნებს — ნივთი მართლა გავიდა
  assert.equal(order.stock.state, "committed");
  assert.equal(await stockOf(orderId), STOCK);
});

test("კურიერთან გადახდას ბანკის დადასტურება არ სჭირდება", async () => {
  const orderId = await makeOrder({
    orderStatus: "confirmed",
    method: "cash_on_delivery",
    stockState: "committed",
  });

  const outcome = await changeOrderStatus(db, orderId, "shipped", UID, NOW + 1000);
  assert.equal(outcome.kind, "changed");
  assert.equal((await read(orderId)).orderStatus, "shipped");
});

test("ხელით გაუქმება რეზერვს აბრუნებს", async () => {
  const orderId = await makeOrder();

  const outcome = await changeOrderStatus(db, orderId, "cancelled", UID, NOW + 1000);
  assert.deepEqual(outcome, {
    kind: "changed",
    from: "new",
    to: "cancelled",
    stockReleased: true,
  });

  assert.equal(await stockOf(orderId), STOCK + QTY);

  const order = await read(orderId);
  assert.equal(order.orderStatus, "cancelled");
  assert.equal(order.stock.state, "released");
  assert.equal(order.stock.reservedUntil, null);
  assert.equal(order.stock.releaseReason, "admin", "მიზეზი ავტომატიკისგან განსხვავდება");
  assert.equal(order.stock.changedAt, NOW + 1000);
});

test("კურიერთან გადახდაზეც ბრუნდება მარაგი, თუმცა რეზერვი არასოდეს ყოფილა", async () => {
  /*
    ⚠ სწორედ ეს შემთხვევა გამორჩებოდა, ავტომატიკის პირობა რომ გადმომეწერა:
    კურიერთან გადახდაზე მარაგი შექმნისთანავე ჩამოიჭრება
    (`lib/create-order.ts`), ანუ `reserved` აქ არ არსებობს და
    `state === "reserved"` შემოწმება მარაგს ჩუმად დაკარგავდა.
  */
  const orderId = await makeOrder({ method: "cash_on_delivery", stockState: "committed" });

  const outcome = await changeOrderStatus(db, orderId, "cancelled", UID, NOW + 1000);
  assert.equal(outcome.kind, "changed");
  assert.equal(await stockOf(orderId), STOCK + QTY);
  assert.equal((await read(orderId)).stock.state, "released");
});

test("უკვე დაბრუნებული მარაგი მეორედ არ ბრუნდება", async () => {
  const orderId = await makeOrder({ orderStatus: "confirmed", stockState: "released" });

  const outcome = await changeOrderStatus(db, orderId, "cancelled", UID, NOW + 1000);
  assert.deepEqual(outcome, {
    kind: "changed",
    from: "confirmed",
    to: "cancelled",
    stockReleased: false,
  });

  assert.equal(await stockOf(orderId), STOCK, "მარაგს ხელი არ ხლებია");
});

test("ხელმოწერილი განაცხადის გაუქმება აკრძალულია", async () => {
  /*
    ⚠ ჩვენი გაუქმება კრედოს განაცხადს არ აუქმებს: ბანკის მხარეს
    ხელშეკრულება ცოცხალი რჩება და თანხაც ჩაირიცხება. ცალმხრივი გაუქმება
    კლიენტს კრედიტს დაუტოვებდა ნივთის გარეშე.
  */
  const orderId = await makeOrder({ paymentStatus: "committed", stockState: "committed" });

  const outcome = await changeOrderStatus(db, orderId, "cancelled", UID, NOW + 1000);
  assert.equal(outcome.kind, "rejected");

  const order = await read(orderId);
  assert.equal(order.orderStatus, "new");
  assert.equal(order.stock.state, "committed");
  assert.equal(await stockOf(orderId), STOCK, "მარაგი არ შეხებია");
});

test("საბოლოო მდგომარეობიდან გასვლა არ არსებობს", async () => {
  const orderId = await makeOrder({ orderStatus: "cancelled", stockState: "released" });

  for (const to of ["new", "confirmed", "shipped", "completed"] as const) {
    const outcome = await changeOrderStatus(db, orderId, to, UID, NOW + 1000);
    assert.equal(outcome.kind, "rejected", to);
  }

  assert.equal((await read(orderId)).orderStatus, "cancelled");
});

test("იმავე მდგომარეობაზე დაჭერა ჟურნალს არ ასქელებს", async () => {
  /*
    ⚠ ორჯერ დაწკაპუნება ან ორი მენეჯერი ერთსა და იმავე ეკრანზე: მეორე
    მოთხოვნა ჟურნალში „დადასტურებული → დადასტურებული" ჩანაწერს არ უნდა
    ტოვებდეს.
  */
  const orderId = await makeOrder({ orderStatus: "confirmed" });

  const outcome = await changeOrderStatus(db, orderId, "confirmed", UID, NOW + 1000);
  assert.deepEqual(outcome, { kind: "unchanged", status: "confirmed" });

  const order = await read(orderId);
  assert.equal(order.statusHistory, undefined);
  assert.equal(order.updatedAt, NOW);
});

test("სრული გზა: ახალი → დადასტურებული → გაგზავნილი → დასრულებული", async () => {
  const orderId = await makeOrder({ paymentStatus: "committed", stockState: "committed" });

  for (const [i, to] of (["confirmed", "shipped", "completed"] as const).entries()) {
    const outcome = await changeOrderStatus(db, orderId, to, UID, NOW + i);
    assert.equal(outcome.kind, "changed", to);
  }

  const order = await read(orderId);
  assert.equal(order.orderStatus, "completed");
  assert.deepEqual(
    order.statusHistory?.map((e) => `${e.from}→${e.to}`),
    ["new→confirmed", "confirmed→shipped", "shipped→completed"],
  );
});

test("არარსებული შეკვეთა უარყოფილია და არაფერს ქმნის", async () => {
  const outcome = await changeOrderStatus(db, "nonexistent", "confirmed", UID, NOW);
  assert.equal(outcome.kind, "rejected");
  assert.equal((await db.collection("orders").doc("nonexistent").get()).exists, false);
});

// ────────────────────────────────────────────────────────────
// შეუსაბამობა: ფული შემოვიდა, შეკვეთა კი დახურულია
// ────────────────────────────────────────────────────────────

/** ბანკის პასუხის იმიტაცია პროვაიდერის გარეშე. */
function bankSaid(status: PaymentStatus): ProviderStatusResult {
  return { status, providerStatus: 12, providerAmount: null, raw: "" };
}

function conflictOf(order: Order): boolean {
  return hasPaymentConflict(
    order.payment.status,
    order.orderStatus,
    order.conflictAck?.paymentStatus,
  );
}

test("გაუქმების შემდეგ ხელმოწერა: შეუსაბამობა ჩნდება", async () => {
  /*
    ⚠ ეს არის სწორედ ის ნახვრეტი, რომლისთვისაც ბანერი გაკეთდა. გაუქმება
    `approved`-ზე დაშვებულია, პოლინგი კი გრძელდება — ანუ კლიენტს
    ხელმოწერა გაუქმების შემდეგაც შეუძლია.
  */
  const orderId = await makeOrder({ paymentStatus: "approved" });

  assert.equal((await changeOrderStatus(db, orderId, "cancelled", UID, NOW)).kind, "changed");
  assert.equal(await stockOf(orderId), STOCK + QTY, "მარაგი დაბრუნდა");

  await applyStatus(db, orderId, bankSaid("committed"), "cron", NOW + 2000);

  const order = await read(orderId);
  assert.equal(order.orderStatus, "cancelled");
  assert.equal(order.payment.status, "committed");
  assert.equal(conflictOf(order), true, "ბანერი უნდა ჩანდეს");

  // ⚠ მარაგი მეორედ არ ჩამოიჭრა: ნივთი უკვე გათავისუფლებულია
  assert.equal(await stockOf(orderId), STOCK + QTY);
});

test("ჩვეულებრივი ავტომატური გაუქმება ბანერს არ იწვევს", async () => {
  const orderId = await makeOrder();

  await applyStatus(db, orderId, bankSaid("declined"), "cron", NOW + 2000);

  const order = await read(orderId);
  assert.equal(order.orderStatus, "cancelled");
  assert.equal(conflictOf(order), false, "ბანკის უარი შეუსაბამობა არ არის");
});

test("დახურვა ავტორს და გადახდის სტატუსს იმახსოვრებს", async () => {
  const orderId = await makeOrder({
    orderStatus: "cancelled",
    paymentStatus: "committed",
    stockState: "released",
  });

  const outcome = await ackPaymentConflict(db, orderId, UID, NOW + 5000);
  assert.deepEqual(outcome, { kind: "acked", paymentStatus: "committed" });

  const order = await read(orderId);
  assert.deepEqual(order.conflictAck, { at: NOW + 5000, by: UID, paymentStatus: "committed" });
  assert.equal(conflictOf(order), false, "ბანერი დაიხურა");
});

test("შეუსაბამობის გარეშე დახურვა უარყოფილია და არაფერს წერს", async () => {
  const orderId = await makeOrder({
    orderStatus: "confirmed",
    paymentStatus: "committed",
    stockState: "committed",
  });

  const outcome = await ackPaymentConflict(db, orderId, UID, NOW + 5000);
  assert.equal(outcome.kind, "rejected");

  const order = await read(orderId);
  assert.equal(order.conflictAck, undefined);
  assert.equal(order.updatedAt, NOW, "დოკუმენტს ხელი არ ხლებია");
});

test("მეორედ დახურვა უარყოფილია", async () => {
  const orderId = await makeOrder({
    orderStatus: "cancelled",
    paymentStatus: "committed",
    stockState: "released",
  });

  await ackPaymentConflict(db, orderId, UID, NOW + 5000);
  const again = await ackPaymentConflict(db, orderId, "sxva-uid", NOW + 6000);

  assert.equal(again.kind, "rejected");
  assert.equal((await read(orderId)).conflictAck?.by, UID, "პირველი ავტორი დარჩა");
});

test("დახურვის შემდეგ თანხის ჩარიცხვა ბანერს აბრუნებს", async () => {
  /*
    ⚠ მენეჯერმა `committed`-ზე დახურა, რადგან ბანკში გაუქმება შეათანხმა.
    თუ თანხა მაინც ჩაირიცხა, ეს ნიშნავს, რომ შეთანხმება არ შესრულდა —
    და ეს სწორედ ისაა, რაც ხელახლა უნდა გამოჩნდეს.
  */
  const orderId = await makeOrder({
    orderStatus: "cancelled",
    paymentStatus: "committed",
    stockState: "released",
  });

  await ackPaymentConflict(db, orderId, UID, NOW + 5000);
  await applyStatus(db, orderId, bankSaid("settled"), "cron", NOW + 6000);

  const order = await read(orderId);
  assert.equal(order.payment.status, "settled");
  assert.equal(conflictOf(order), true, "ახალი ფაქტი — ბანერი დაბრუნდა");
});

test("ბანკის მხრიდან გაუქმება ბანერს თავისით ხურავს", async () => {
  const orderId = await makeOrder({
    orderStatus: "cancelled",
    paymentStatus: "committed",
    stockState: "released",
  });

  assert.equal(conflictOf(await read(orderId)), true);

  await applyStatus(db, orderId, bankSaid("cancelled"), "cron", NOW + 6000);

  assert.equal(conflictOf(await read(orderId)), false, "ხელით დახურვა არ დასჭირდა");
});

// ────────────────────────────────────────────────────────────
// ვადაგასული შეკვეთა: ადამიანს ბანკის კითხვა შეუძლია
// ────────────────────────────────────────────────────────────

/** ჩანაცვლებული პროვაიდერი — პასუხს ტესტი კარნახობს. */
function stub(status: PaymentStatus, providerStatus: number | null): PaymentProvider {
  return {
    id: "credo",
    method: "installment",
    supports: () => true,
    async createPayment(input) {
      return { redirectUrl: "https://bank.test/x", externalOrderCode: input.externalOrderCode, raw: "" };
    },
    async fetchStatus() {
      return { status, providerStatus, providerAmount: null, raw: '{"status":404,"data":"no data"}' };
    },
  };
}

const always = (p: PaymentProvider) => () => p;

test("ვადაგასულს ავტომატიკა აღარ ეხება, ადამიანი კი ეკითხება", async () => {
  const orderId = await makeOrder({
    orderStatus: "abandoned",
    paymentStatus: "expired",
    stockState: "released",
  });

  // cron-ს ეს შეკვეთა აღარ აინტერესებს
  const auto = await pollOrder(db, orderId, always(stub("pending", null)), "cron", NOW + 1000);
  assert.equal(auto.kind, "skipped");

  // ადამიანის ცხადი ქმედება კი გადის
  const manual = await pollOrder(db, orderId, always(stub("pending", null)), "admin", NOW + 2000);
  assert.notEqual(manual.kind, "skipped");
});

test("ბანკის ცარიელი პასუხი ვადაგასულ შეკვეთას არ აცოცხლებს", async () => {
  /*
    ⚠ `404 no data` ჩვენს კოდში `pending`-ად ითარგმნება. დაცვის გარეშე
    ხელით შემოწმება `expired`-ს `pending`-ად აქცევდა: მკვდარი შეკვეთა
    გაცოცხლდებოდა, პოლინგი თავიდან დაიწყებდა და მყიდველის გვერდზეც ისევ
    „მიმდინარეობს განხილვა" გამოჩნდებოდა.
  */
  const orderId = await makeOrder({
    orderStatus: "abandoned",
    paymentStatus: "expired",
    stockState: "released",
  });

  await pollOrder(db, orderId, always(stub("pending", null)), "admin", NOW + 2000);

  const order = await read(orderId);
  assert.equal(order.payment.status, "expired", "სტატუსი უკან არ წაწეულა");
  assert.equal(order.orderStatus, "abandoned");
  assert.equal(order.payment.pollNextAt, null, "პოლინგი არ დაწყებულა");
  assert.equal(order.payment.checkedAt, NOW + 2000, "შემოწმების დრო მაინც ჩაიწერა");
  assert.equal(order.payment.events.length, 1, "მტკიცებულება ჩაიწერა");
  assert.equal(order.payment.events[0].source, "admin");
});

test("ვადაგასულზე ხელმოწერა აღმოჩნდა: სტატუსი ჩაიწერა და ბანერი აინთო", async () => {
  /*
    ⚠ ეს არის ის მიზეზი, რის გამოც ხელით შემოწმება საერთოდ გაიხსნა.
    ჩვენი 24-საათიანი ვადა **ჩვენი** გამოგონებაა და არა ბანკის: კლიენტს
    ძველი ბმულით განვადების დასრულება მოგვიანებითაც შეუძლია.
  */
  const orderId = await makeOrder({
    orderStatus: "abandoned",
    paymentStatus: "expired",
    stockState: "released",
  });

  const outcome = await pollOrder(db, orderId, always(stub("committed", 12)), "admin", NOW + 2000);
  assert.equal(outcome.kind, "updated");

  const order = await read(orderId);
  assert.equal(order.payment.status, "committed");
  assert.equal(order.payment.providerStatus, 12);
  assert.equal(conflictOf(order), true, "შეუსაბამობის ბანერი აინთო");

  // ⚠ მარაგი უკვე დაბრუნებულია და ხელახლა არ ეჭირება
  assert.equal(order.stock.state, "released");
  assert.equal(await stockOf(orderId), STOCK);
});

test("ერთფეროვანი პოლინგი ჟურნალს აღარ ავსებს", async () => {
  const orderId = await makeOrder();
  const provider = always(stub("pending", null));

  for (let i = 0; i < 10; i++) {
    await pollOrder(db, orderId, provider, "cron", NOW + i * 1000);
  }

  const order = await read(orderId);
  assert.equal(order.payment.events.length, 1, "ათი იდენტური პასუხი — ერთი ხაზი");
  assert.equal(order.payment.events[0].repeats, 10);
  assert.equal(order.payment.events[0].at, NOW, "პირველი პასუხის დრო");
  assert.equal(order.payment.events[0].lastAt, NOW + 9000, "ბოლოს");
  assert.equal(order.payment.checkedAt, NOW + 9000, "შემოწმების დრო ყოველ ჯერზე ახლდება");
});

// ────────────────────────────────────────────────────────────
// ხელით რედაქტირება: მიწოდების ფასი და შენიშვნა
// ────────────────────────────────────────────────────────────

test("მიწოდების ფასი იწერება, ჯამი გადაითვლება, subtotal ხელუხლებელია", async () => {
  /*
    ⚠ `subtotal` ბანკშია დარეგისტრირებული და გადამისამართების შემდეგ
    შეცვლადი აღარ არის. მიწოდება განვადებით არასოდეს ფინანსდება — ის
    მხოლოდ `total`-ში უნდა ჯდებოდეს.
  */
  const orderId = await makeOrder();
  const before = await read(orderId);
  assert.equal(before.deliveryFeePending, true, "საწყისი მდგომარეობა");

  const outcome = await editOrder(db, orderId, { deliveryFee: 20 }, UID, NOW + 1000);
  assert.deepEqual(outcome, { kind: "saved", changed: ["deliveryFee"] });

  const order = await read(orderId);
  assert.equal(order.deliveryFee, 20);
  assert.equal(order.deliveryFeePending, false);
  assert.equal(order.subtotal, 60 * QTY, "subtotal არ შეხებია");
  assert.equal(order.total, 60 * QTY + 20);

  assert.deepEqual(order.edits, [
    { at: NOW + 1000, by: UID, field: "deliveryFee", from: "დასაზუსტებელი", to: "20" },
  ]);
});

test("ფასის მძიმეები მრგვალდება და აღარ გროვდება", async () => {
  const orderId = await makeOrder();

  await editOrder(db, orderId, { deliveryFee: 8.1 * 3 }, UID, NOW + 1000);

  const order = await read(orderId);
  assert.equal(order.deliveryFee, 24.3, "8.1 * 3 = 24.299999999999997");
  assert.equal(order.total, 60 * QTY + 24.3);
});

test("დახურულ შეკვეთაზე ფასი აღარ იცვლება", async () => {
  const orderId = await makeOrder({
    orderStatus: "cancelled",
    paymentStatus: "declined",
    stockState: "released",
  });

  const outcome = await editOrder(db, orderId, { deliveryFee: 20 }, UID, NOW + 1000);
  assert.equal(outcome.kind, "rejected");

  const order = await read(orderId);
  assert.equal(order.deliveryFeePending, true, "არაფერი ჩაწერილა");
  assert.equal(order.updatedAt, NOW);
});

test("აკრეფის შეცდომა ჯამს ვერ გაანადგურებს", async () => {
  /*
    ⚠ მძიმის არასწორად დასმა (`2000` ნაცვლად `20`-ისა) მყიდველს თავის
    გვერდზე ათჯერ გაზრდილ ჯამს აჩვენებდა.
  */
  const orderId = await makeOrder();

  for (const fee of [-1, MAX_DELIVERY_FEE + 1]) {
    const outcome = await editOrder(db, orderId, { deliveryFee: fee }, UID, NOW + 1000);
    assert.equal(outcome.kind, "rejected", String(fee));
  }

  assert.equal((await read(orderId)).deliveryFeePending, true);
});

test("ნული ლეგიტიმური ფასია და დასაზუსტებელს ხურავს", async () => {
  // უფასო მიწოდება შეთანხმებულია — ეს „ჯერ არ ვიცით"-ისგან განსხვავდება
  const orderId = await makeOrder();

  const outcome = await editOrder(db, orderId, { deliveryFee: 0 }, UID, NOW + 1000);
  assert.equal(outcome.kind, "saved");

  const order = await read(orderId);
  assert.equal(order.deliveryFee, 0);
  assert.equal(order.deliveryFeePending, false, "შეთანხმებულია და არა დასაზუსტებელი");
  assert.equal(order.total, 60 * QTY);
});

test("შენიშვნა დახურულ შეკვეთაზეც იწერება", async () => {
  const orderId = await makeOrder({
    orderStatus: "cancelled",
    paymentStatus: "declined",
    stockState: "released",
  });

  const outcome = await editOrder(db, orderId, { adminNote: "კლიენტმა გადაიფიქრა" }, UID, NOW + 1000);
  assert.deepEqual(outcome, { kind: "saved", changed: ["adminNote"] });
  assert.equal((await read(orderId)).adminNote, "კლიენტმა გადაიფიქრა");
});

test("ერთი ველის შენახვა მეორეს არ შლის", async () => {
  /*
    ⚠ `undefined` ნიშნავს „არ მეხება" და არა „გაასუფთავე". ამის გარეშე
    შენიშვნის შენახვა მიწოდების ფასს ჩუმად წაშლიდა.
  */
  const orderId = await makeOrder();

  await editOrder(db, orderId, { deliveryFee: 15 }, UID, NOW + 1000);
  await editOrder(db, orderId, { adminNote: "დავურეკე" }, UID, NOW + 2000);

  const order = await read(orderId);
  assert.equal(order.deliveryFee, 15, "ფასი ადგილზეა");
  assert.equal(order.adminNote, "დავურეკე");
  assert.equal(order.total, 60 * QTY + 15);
});

test("იმავე მნიშვნელობის შენახვა ჟურნალს არ ასქელებს", async () => {
  const orderId = await makeOrder();

  await editOrder(db, orderId, { deliveryFee: 20 }, UID, NOW + 1000);
  const again = await editOrder(db, orderId, { deliveryFee: 20 }, UID, NOW + 2000);

  assert.deepEqual(again, { kind: "unchanged" });

  const order = await read(orderId);
  assert.equal(order.edits?.length, 1);
  assert.equal(order.updatedAt, NOW + 1000, "დოკუმენტს ხელი არ ხლებია");
});

test("გრძელი შენიშვნა ჟურნალს არ ბერავს", async () => {
  const orderId = await makeOrder();
  const long = "ა".repeat(MAX_ADMIN_NOTE + 500);

  await editOrder(db, orderId, { adminNote: long }, UID, NOW + 1000);

  const order = await read(orderId);
  assert.equal(order.adminNote?.length, MAX_ADMIN_NOTE, "ველი იჭრება");
  assert.equal(order.edits?.[0].to.length, MAX_EDIT_VALUE, "ჟურნალში უფრო მოკლედ");
});

test("არარსებული შეკვეთა უარყოფილია და არაფერს ქმნის", async () => {
  const outcome = await editOrder(db, "nonexistent", { deliveryFee: 20 }, UID, NOW);
  assert.equal(outcome.kind, "rejected");
  assert.equal((await db.collection("orders").doc("nonexistent").get()).exists, false);
});
