/**
 * სტატუსების პოლინგი და მარაგის დაბრუნება — ემულატორზე, **ჩანაცვლებული
 * პროვაიდერით**.
 *
 * გაშვება:  npm run test:emulator
 *
 * ⚠ ბანკს არც ერთი ზარი არ მიდის: `PaymentProvider` ინტერფეისია და ტესტი
 * მის ნაცვლად საკუთარ იმპლემენტაციას აწვდის. სწორედ ამისთვის გამოიყო
 * კონტრაქტი `types/index.ts`-ში.
 */

import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import {
  findOrdersToPoll,
  pollOrder,
  POLL_INTERVAL_MS,
  releaseExpiredReservations,
  runPaymentPoll,
} from "../lib/poll-payment.ts";
import type { Order, PaymentMethod, PaymentProvider, PaymentStatus } from "../types/index.ts";

const PROJECT_ID = "demo-geomarti";
const HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const NOW = new Date(2026, 8, 17, 12, 0, 0).getTime();

let app: App;
let db: Firestore;

/** ჩანაცვლებული პროვაიდერი — პასუხს ტესტი კარნახობს. */
function stubProvider(reply: {
  status: PaymentStatus;
  providerStatus: number | null;
  /** ბანკის მხარეს დარეგისტრირებული თანხა ლარებში; `undefined` — არ დააბრუნა */
  amount?: number | null;
  raw?: string;
}) {
  const state = { calls: 0 };

  const provider: PaymentProvider = {
    id: "credo",
    method: "installment",
    supports: () => true,
    async createPayment(input) {
      return { redirectUrl: "https://bank.test/x", externalOrderCode: input.externalOrderCode, raw: "" };
    },
    async fetchStatus() {
      state.calls++;
      return {
        status: reply.status,
        providerStatus: reply.providerStatus,
        providerAmount: reply.amount ?? null,
        raw: reply.raw ?? `{"status":200,"data":${reply.providerStatus}}`,
      };
    },
  };

  return { provider, state };
}

async function wipe() {
  const res = await fetch(
    `http://${HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  if (!res.ok) throw new Error(`ემულატორის გასუფთავება ჩავარდა: ${res.status}`);
}

type OrderOptions = {
  method?: PaymentMethod;
  status?: PaymentStatus;
  providerStatus?: number | null;
  stockState?: "reserved" | "committed" | "released";
  reservedUntil?: number | null;
  pollNextAt?: number | null;
  externalOrderCode?: string | null;
  qty?: number;
};

/** შეკვეთა + პროდუქტი მარაგით. აბრუნებს შეკვეთის იდენტიფიკატორს. */
async function makeOrder(options: OrderOptions = {}): Promise<string> {
  const qty = options.qty ?? 2;
  const productId = `p-${randomUUID().slice(0, 8)}`;

  await db.collection("products").doc(productId).set({
    slug: productId,
    categoryId: "teknika",
    title: { ka: "ნივთი", en: "Item", ru: "Товар" },
    price: 60,
    stockQty: 3,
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
        qty,
        lineTotal: 60 * qty,
        imageUrl: "",
      },
    ],
    customer: { name: "გიორგი", phone: "555123456", locale: "ka", termsVersion: "x", termsAcceptedAt: NOW },
    delivery: { region: "tbilisi", city: "თბილისი", address: "ჭავჭავაძის 1" },
    subtotal: 60 * qty,
    deliveryFee: 0,
    deliveryFeePending: true,
    total: 60 * qty,
    orderStatus: "new",
    payment: {
      method: options.method ?? "installment",
      providerId: "credo",
      status: options.status ?? "pending",
      externalOrderCode:
        options.externalOrderCode === undefined ? "GM26090042A1" : options.externalOrderCode,
      providerStatus: options.providerStatus ?? null,
      redirectUrl: "https://bank.test/x",
      feeRate: 0.03,
      checkedAt: null,
      pollNextAt: options.pollNextAt === undefined ? NOW - 1000 : options.pollNextAt,
      attempts: [],
      events: [],
    },
    stock: {
      state: options.stockState ?? "reserved",
      reservedUntil: options.reservedUntil === undefined ? NOW + 3_600_000 : options.reservedUntil,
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

const always = (p: PaymentProvider) => () => p;

before(() => {
  process.env.FIRESTORE_EMULATOR_HOST = HOST;
  app = initializeApp({ projectId: PROJECT_ID }, `poll-${randomUUID()}`);
  db = getFirestore(app);
});

after(async () => {
  await deleteApp(app);
});

beforeEach(async () => {
  await wipe();
});

// ────────────────────────────────────────────────────────────

test("ბანკი განაცხადს ხედავს: კოდი იწერება და რეზერვს ვადა ეხსნება", async () => {
  /*
    ⚠ ეს არის ის გადასვლა, რომელიც ცოცხალ განაცხადს იცავს. განხილვა
    დღეებს გრძელდება (ფილიალი, ვიდეო-მონიტორინგი); თუ `reservedUntil`
    დარჩებოდა, 24 საათში ავტომატიკა მას „მიტოვებულად" გამოაცხადებდა.
  */
  const orderId = await makeOrder();
  const { provider } = stubProvider({ status: "pending", providerStatus: 2 });

  const outcome = await pollOrder(db, orderId, always(provider), "cron", NOW);
  assert.equal(outcome.kind, "unchanged");

  const order = await read(orderId);
  assert.equal(order.payment.providerStatus, 2);
  assert.equal(order.stock.reservedUntil, null, "ვადა მოიხსნა");
  assert.equal(order.stock.state, "reserved", "მარაგი კვლავ დაკავებულია");
  assert.equal(order.payment.pollNextAt, NOW + POLL_INTERVAL_MS);
  assert.equal(order.payment.checkedAt, NOW);
  assert.equal(order.payment.events.length, 1);
});

test("სტატუსი 12: მარაგი საბოლოოდ ჩამოიჭრება", async () => {
  const orderId = await makeOrder();
  const { provider } = stubProvider({ status: "committed", providerStatus: 12 });

  const outcome = await pollOrder(db, orderId, always(provider), "cron", NOW);
  assert.equal(outcome.kind, "updated");

  const order = await read(orderId);
  assert.equal(order.payment.status, "committed");
  assert.equal(order.stock.state, "committed");
  assert.equal(order.stock.reservedUntil, null);
  assert.equal(order.payment.pollNextAt, NOW + POLL_INTERVAL_MS, "ჯერ საბოლოო არ არის");
  assert.equal(await stockOf(orderId), 3, "მარაგი უკვე ჩამოჭრილია, აღარ ეხება");
});

test("სტატუსი 5: პოლინგი ჩერდება", async () => {
  const orderId = await makeOrder();
  const { provider } = stubProvider({ status: "settled", providerStatus: 5 });

  await pollOrder(db, orderId, always(provider), "cron", NOW);

  const order = await read(orderId);
  assert.equal(order.payment.status, "settled");
  assert.equal(order.payment.pollNextAt, null, "საბოლოო სტატუსი რიგიდან გამოდის");
});

test("ბანკის უარი: მარაგი ბრუნდება და შეკვეთა იხურება", async () => {
  const orderId = await makeOrder({ qty: 2 });
  assert.equal(await stockOf(orderId), 3);

  const { provider } = stubProvider({ status: "declined", providerStatus: 6 });
  const outcome = await pollOrder(db, orderId, always(provider), "cron", NOW);

  assert.equal(outcome.kind, "updated");
  assert.equal(await stockOf(orderId), 5, "3 + 2 = 5");

  const order = await read(orderId);
  assert.equal(order.stock.state, "released");
  assert.equal(order.stock.releaseReason, "declined");
  assert.equal(order.orderStatus, "cancelled");
  assert.equal(order.payment.pollNextAt, null);
});

test("მარაგი ორჯერ არ ბრუნდება", async () => {
  /*
    cron-ის გადაფარვა ან ადმინის ორმაგი დაწკაპუნება რეალური სცენარია.
    დაცვა `stock.state === "reserved"` პირობაა.
  */
  const orderId = await makeOrder({ qty: 2 });
  const { provider } = stubProvider({ status: "declined", providerStatus: 6 });

  await pollOrder(db, orderId, always(provider), "cron", NOW);
  const after = await stockOf(orderId);

  await pollOrder(db, orderId, always(provider), "admin", NOW + 1000);
  assert.equal(await stockOf(orderId), after, "მეორედ არაფერი დაემატა");
});

test("`no data`: ძველი კოდი არ გადაიწერება", async () => {
  /*
    ⚠ ბანკის ერთჯერადმა შეფერხებამ არ უნდა წაშალოს ინფორმაცია იმის
    შესახებ, რომ განაცხადი არსებობს — თორემ შეკვეთა ისევ ვადაგასვლის
    რიგში დაბრუნდებოდა და ცოცხალი განაცხადი გაუქმდებოდა.
  */
  const orderId = await makeOrder({ providerStatus: 2, reservedUntil: null });
  const { provider } = stubProvider({ status: "pending", providerStatus: null });

  await pollOrder(db, orderId, always(provider), "cron", NOW);

  const order = await read(orderId);
  assert.equal(order.payment.providerStatus, 2, "ძველი კოდი შენარჩუნდა");
  assert.equal(order.stock.reservedUntil, null);
});

test("კურიერთან გადახდა პოლინგში არ მონაწილეობს", async () => {
  const orderId = await makeOrder({ method: "cash_on_delivery", stockState: "committed" });
  const { provider, state } = stubProvider({ status: "declined", providerStatus: 6 });

  const outcome = await pollOrder(db, orderId, always(provider), "cron", NOW);

  assert.equal(outcome.kind, "skipped");
  assert.equal(state.calls, 0, "ბანკს არც მივმართეთ");
});

test("ბანკის კოდის გარეშე შეკვეთა გამოტოვდება", async () => {
  const orderId = await makeOrder({ externalOrderCode: null });
  const { provider, state } = stubProvider({ status: "pending", providerStatus: 2 });

  const outcome = await pollOrder(db, orderId, always(provider), "cron", NOW);
  assert.equal(outcome.kind, "skipped");
  assert.equal(state.calls, 0);
});

// ── ვადაგასული რეზერვები ──

test("კლიენტმა ბმული არ გახსნა: რეზერვი თავისუფლდება", async () => {
  const orderId = await makeOrder({ qty: 2, reservedUntil: NOW - 1000 });

  const released = await releaseExpiredReservations(db, NOW);
  assert.deepEqual(released, [orderId]);

  assert.equal(await stockOf(orderId), 5, "3 + 2 = 5");

  const order = await read(orderId);
  assert.equal(order.payment.status, "expired");
  assert.equal(order.stock.state, "released");
  assert.equal(order.stock.releaseReason, "expired");
  assert.equal(order.orderStatus, "abandoned", "გაუქმებული არ არის — არავის არაფერი გაუუქმებია");
});

test("ცოცხალი განაცხადი ვადაგასულებში არ ხვდება", async () => {
  /*
    ბანკს განაცხადი აქვს (`reservedUntil: null`), ანუ განხილვა მიმდინარეობს.
    ეს ის შემთხვევაა, სადაც ავტომატური გაუქმება ყველაზე მეტ ზიანს
    მოიტანდა — კლიენტს დამტკიცებული განვადება გაუუქმდებოდა.
  */
  await makeOrder({ providerStatus: 2, reservedUntil: null });
  const released = await releaseExpiredReservations(db, NOW + 86_400_000);
  assert.deepEqual(released, []);
});

test("ჯერ არ ვადაგასული რეზერვი ხელუხლებელია", async () => {
  await makeOrder({ reservedUntil: NOW + 3_600_000 });
  const released = await releaseExpiredReservations(db, NOW);
  assert.deepEqual(released, []);
});

// ── რიგის შერჩევა ──

test("რიგში მხოლოდ ვადამოსული შეკვეთები ხვდება", async () => {
  const due = await makeOrder({ pollNextAt: NOW - 1000, reservedUntil: null });
  await makeOrder({ pollNextAt: NOW + 3_600_000, reservedUntil: null });
  await makeOrder({ pollNextAt: null, reservedUntil: null });

  const ids = await findOrdersToPoll(db, NOW);
  assert.deepEqual(ids, [due]);
});

test("დასრულებული გადახდა რიგს არ იკავებს", async () => {
  /*
    ⚠ Firestore-ში `null` რიცხვებზე ადრე ლაგდება: მარტო `<= now` მათაც
    წამოიღებდა და ლიმიტის ფანჯარას სამუდამოდ დაიკავებდნენ. `> 0` სწორედ
    ამას ჭრის.
  */
  for (let i = 0; i < 3; i++) await makeOrder({ pollNextAt: null, reservedUntil: null });
  assert.deepEqual(await findOrdersToPoll(db, NOW), []);
});

test("runPaymentPoll ორივე სამუშაოს ასრულებს", async () => {
  const expiring = await makeOrder({ reservedUntil: NOW - 1000, pollNextAt: null, qty: 1 });
  const due = await makeOrder({ reservedUntil: null, pollNextAt: NOW - 1000 });

  const { provider } = stubProvider({ status: "committed", providerStatus: 12 });
  const summary = await runPaymentPoll(db, always(provider), NOW);

  assert.equal(summary.expired, 1);
  assert.equal(summary.checked, 1);
  assert.equal(summary.updated, 1);
  assert.equal(summary.failed, 0);

  assert.equal((await read(expiring)).orderStatus, "abandoned");
  assert.equal((await read(due)).payment.status, "committed");
});

test("პროვაიდერის ჩავარდნა შეკვეთას არ აფუჭებს", async () => {
  const orderId = await makeOrder();
  const failing: PaymentProvider = {
    id: "credo",
    method: "installment",
    supports: () => true,
    async createPayment(input) {
      return { redirectUrl: "", externalOrderCode: input.externalOrderCode, raw: "" };
    },
    async fetchStatus() {
      throw new Error("ქსელი მიუწვდომელია");
    },
  };

  const outcome = await pollOrder(db, orderId, always(failing), "cron", NOW);
  assert.equal(outcome.kind, "failed");

  const order = await read(orderId);
  assert.equal(order.payment.status, "pending", "სტატუსი არ შეცვლილა");
  assert.equal(order.stock.state, "reserved", "მარაგი არ დაბრუნებულა");
});

// ── ბანკის თანხის შედარება ──

test("ბანკის თანხა ინახება, როცა ემთხვევა", async () => {
  const orderId = await makeOrder({ qty: 2 }); // 60 × 2 = 120 ₾
  const { provider } = stubProvider({ status: "pending", providerStatus: 2, amount: 120 });

  await pollOrder(db, orderId, always(provider), "cron", NOW);

  const order = await read(orderId);
  assert.equal(order.payment.providerAmount, 120);
  assert.equal(order.payment.events[0].note ?? "", "", "შეუსაბამობის შენიშვნა არ უნდა იყოს");
});

test("თანხის შეუსაბამობა ისტორიაში ცხადად აღინიშნება", async () => {
  /*
    ⚠ ეს არის ის ერთი შემთხვევა, რომელიც `info.Amount`-ის გამო საერთოდ
    გახდა დასაჭერი: ბანკმა 60 ₾ დაარეგისტრირა, ჩვენ კი 120 ₾
    ვგულისხმობდით — ანუ `price` ხაზის ჯამად წაიკითხა. ამის შემჩნევა
    სხვაგვარად მხოლოდ ბუღალტერიაზე მოხერხდებოდა, თვეების შემდეგ.
  */
  const orderId = await makeOrder({ qty: 2 }); // ჩვენთან 120 ₾
  const { provider } = stubProvider({ status: "pending", providerStatus: 2, amount: 60 });

  await pollOrder(db, orderId, always(provider), "cron", NOW);

  const order = await read(orderId);
  assert.equal(order.payment.providerAmount, 60);

  const note = order.payment.events[0].note ?? "";
  assert.ok(note.includes("თანხა არ ემთხვევა"), note);
  assert.ok(note.includes("60"), note);
  assert.ok(note.includes("120"), note);
});

test("თანხის შეუსაბამობა სტატუსს და მარაგს არ ცვლის", async () => {
  /*
    გაფრთხილება ადამიანისთვისაა. ავტომატური გაუქმება აქ საშიში იქნებოდა:
    შესაძლოა ჩვენი ციფრი იყოს არასწორი და არა ბანკის.
  */
  const orderId = await makeOrder({ qty: 2 });
  const { provider } = stubProvider({ status: "committed", providerStatus: 12, amount: 60 });

  await pollOrder(db, orderId, always(provider), "cron", NOW);

  const order = await read(orderId);
  assert.equal(order.payment.status, "committed");
  assert.equal(order.stock.state, "committed");
  assert.equal(order.orderStatus, "new");
});

test("თანხის არარსებობა ძველ მნიშვნელობას არ შლის", async () => {
  const orderId = await makeOrder({ qty: 2 });

  const first = stubProvider({ status: "pending", providerStatus: 2, amount: 120 });
  await pollOrder(db, orderId, always(first.provider), "cron", NOW);

  const second = stubProvider({ status: "pending", providerStatus: 2, amount: null });
  await pollOrder(db, orderId, always(second.provider), "cron", NOW + 1000);

  const order = await read(orderId);
  assert.equal(order.payment.providerAmount, 120, "ძველი ციფრი შენარჩუნდა");
});
