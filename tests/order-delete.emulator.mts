/**
 * შეკვეთის სამუდამოდ წაშლა — ემულატორზე.
 *
 * გაშვება:  npm run test:emulator
 *
 * ⚠ მთავარი, რასაც ეს ფაილი იცავს: **უარყოფილმა წაშლამ არაფერი არ უნდა
 * შეცვალოს** — არც შეკვეთა, არც გასაღები, არც ჟურნალი. და წარმატებულმა
 * წაშლამ პერსონალური მონაცემი არსად არ უნდა დატოვოს.
 */

import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { deleteOrder } from "../lib/delete-order.ts";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "../types/index.ts";

const PROJECT_ID = "demo-geomarti";
const HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const NOW = new Date(2026, 9, 1, 12, 0, 0).getTime();
const UID = "admin-uid-1";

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

async function makeOrder(options: OrderOptions = {}): Promise<{ id: string; key: string }> {
  const key = randomUUID();
  const ref = db.collection("orders").doc();

  await ref.set({
    orderNumber: "GM26090002",
    publicToken: "t".repeat(32),
    idempotencyKey: key,
    items: [],
    customer: {
      name: "გიორგი",
      phone: "995555123456",
      locale: "ka",
      termsVersion: "x",
      termsAcceptedAt: NOW,
    },
    delivery: { region: "tbilisi", city: "თბილისი", address: "ჭავჭავაძის 1" },
    subtotal: 899,
    deliveryFee: 0,
    deliveryFeePending: true,
    total: 899,
    orderStatus: options.orderStatus ?? "cancelled",
    payment: {
      method: options.method ?? "installment",
      providerId: "credo",
      status: options.paymentStatus ?? "declined",
      externalOrderCode: "GM26090002A1",
      providerStatus: 6,
      redirectUrl: null,
      feeRate: 0.03,
      checkedAt: null,
      pollNextAt: null,
      attempts: [],
      events: [],
    },
    stock: { state: options.stockState ?? "released", reservedUntil: null, changedAt: NOW },
    createdAt: NOW - 1000,
    updatedAt: NOW,
  });

  await db.collection("orderKeys").doc(key).set({ orderId: ref.id, orderNumber: "GM26090002" });

  return { id: ref.id, key };
}

before(async () => {
  app = initializeApp({ projectId: PROJECT_ID }, `delete-${randomUUID()}`);
  db = getFirestore(app);
});

beforeEach(wipe);

after(async () => {
  await deleteApp(app);
});

test("უარყოფილი განაცხადი იშლება გასაღებთან ერთად", async () => {
  const { id, key } = await makeOrder();

  const outcome = await deleteOrder(db, id, UID, NOW);

  assert.deepEqual(outcome, { kind: "deleted", orderNumber: "GM26090002" });
  assert.equal((await db.collection("orders").doc(id).get()).exists, false);
  assert.equal(
    (await db.collection("orderKeys").doc(key).get()).exists,
    false,
    "ძველი ბრაუზერის გამეორება არარსებულ შეკვეთაზე აღარ მიუთითებს",
  );
});

test("ჟურნალში რჩება ვინ, როდის და რა — პერსონალური მონაცემის გარეშე", async () => {
  const { id } = await makeOrder();
  await deleteOrder(db, id, UID, NOW);

  const tomb = (await db.collection("deletedOrders").doc(id).get()).data();
  assert.deepEqual(tomb, {
    orderNumber: "GM26090002",
    total: 899,
    orderStatus: "cancelled",
    paymentMethod: "installment",
    paymentStatus: "declined",
    createdAt: NOW - 1000,
    deletedAt: NOW,
    deletedBy: UID,
  });

  const text = JSON.stringify(tomb);
  for (const pii of ["გიორგი", "555123456", "ჭავჭავაძის"]) {
    assert.ok(!text.includes(pii), `ჟურნალში არ უნდა იყოს: ${pii}`);
  }
});

test("მრიცხველი არ მცირდება — ნომერი ხელახლა არ გაიცემა", async () => {
  await db.collection("counters").doc("orders").set({ value: 2 });
  const { id } = await makeOrder();
  await deleteOrder(db, id, UID, NOW);

  assert.equal((await db.collection("counters").doc("orders").get()).data()?.value, 2);
});

test("ვადაგასული და კურიერთან გაუქმებული შეკვეთაც იშლება", async () => {
  const abandoned = await makeOrder({ orderStatus: "abandoned", paymentStatus: "expired" });
  const cod = await makeOrder({ method: "cash_on_delivery", paymentStatus: "pending" });

  assert.equal((await deleteOrder(db, abandoned.id, UID, NOW)).kind, "deleted");
  assert.equal((await deleteOrder(db, cod.id, UID, NOW)).kind, "deleted");
});

for (const [name, options] of [
  ["ღია შეკვეთა", { orderStatus: "new", paymentStatus: "pending" }],
  ["დასრულებული გაყიდვა", { orderStatus: "completed", method: "cash_on_delivery", paymentStatus: "pending" }],
  ["ფული შემოვიდა, შეკვეთა გაუქმებულია", { paymentStatus: "settled" }],
  ["ბანკში ცოცხალი განაცხადი", { paymentStatus: "approved" }],
  ["დაუბრუნებელი მარაგი", { stockState: "reserved" }],
] as const) {
  test(`უარი: ${name} — არაფერი იცვლება`, async () => {
    const { id, key } = await makeOrder(options as OrderOptions);
    const before = (await db.collection("orders").doc(id).get()).data();

    const outcome = await deleteOrder(db, id, UID, NOW);

    assert.equal(outcome.kind, "blocked");
    assert.deepEqual((await db.collection("orders").doc(id).get()).data(), before);
    assert.equal((await db.collection("orderKeys").doc(key).get()).exists, true);
    assert.equal((await db.collection("deletedOrders").doc(id).get()).exists, false);
  });
}

test("არარსებული შეკვეთა", async () => {
  assert.deepEqual(await deleteOrder(db, "nope", UID, NOW), { kind: "not_found" });
  assert.equal((await db.collection("deletedOrders").doc("nope").get()).exists, false);
});

test("მეორე წაშლა ჩუმად არ „ხერხდება“", async () => {
  const { id } = await makeOrder();
  await deleteOrder(db, id, UID, NOW);
  assert.deepEqual(await deleteOrder(db, id, "other-admin", NOW + 1), { kind: "not_found" });

  const tomb = (await db.collection("deletedOrders").doc(id).get()).data();
  assert.equal(tomb?.deletedBy, UID, "ჟურნალი პირველ წამშლელს ინახავს");
});
