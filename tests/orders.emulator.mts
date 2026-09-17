/**
 * ტრანზაქციის ქცევა ნამდვილ Firestore-თან — **ლოკალურ ემულატორზე**.
 *
 * გაშვება:  npm run test:emulator
 *
 * ⚠ ცოცხალ ბაზას არ ეხება და კვოტას არ ხარჯავს: `FIRESTORE_EMULATOR_HOST`
 * ყველა მოთხოვნას ლოკალურ პროცესზე გადაამისამართებს, პროექტის სახელი კი
 * `demo-` პრეფიქსითაა — ასეთ პროექტს firebase-tools ნამდვილ კრედენშალებს
 * არც კი ეკითხება.
 *
 * ⚠ ეს ფაილი განზრახ **არ** ერქმევა `*.test.mts`: `npm test` სუფთა
 * ლოგიკის ტესტებს უშვებს ყოველგვარი წინაპირობის გარეშე, აქ კი ემულატორი
 * (და მასთან ერთად Java) სჭირდება.
 */

import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { createOrder } from "../lib/create-order.ts";
import type { OrderCustomer, OrderDelivery } from "../types/index.ts";

const PROJECT_ID = "demo-geomarti";
const HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";

/** ფიქსირებული დრო — ნომრები პროგნოზირებადი რომ იყოს. */
const NOW = new Date(2026, 8, 16, 12, 0, 0).getTime();

let app: App;
let db: Firestore;

const CUSTOMER: OrderCustomer = {
  name: "გიორგი",
  phone: "+995555123456",
  locale: "ka",
  termsVersion: "2026-09-05",
  termsAcceptedAt: NOW,
};

const DELIVERY: OrderDelivery = {
  region: "tbilisi",
  city: "თბილისი",
  address: "ჭავჭავაძის 1",
};

function params(overrides: Partial<Parameters<typeof createOrder>[1]> = {}) {
  return {
    idempotencyKey: randomUUID(),
    lines: [{ productId: "p1", qty: 2 }],
    customer: CUSTOMER,
    delivery: DELIVERY,
    method: "installment" as const,
    reservationHours: 24,
    now: NOW,
    ...overrides,
  };
}

/** ემულატორის მონაცემების სრული გასუფთავება — მისივე REST გზით. */
async function wipe() {
  const res = await fetch(
    `http://${HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  if (!res.ok) throw new Error(`ემულატორის გასუფთავება ჩავარდა: ${res.status}`);
}

async function seed() {
  await db.collection("categories").doc("teknika").set({
    purchaseMode: "cart",
    isActive: true,
    name: { ka: "ტექნიკა", en: "Tech", ru: "Техника" },
  });
  await db.collection("categories").doc("sxva").set({
    purchaseMode: "quote",
    isActive: true,
    name: { ka: "სხვა", en: "Other", ru: "Другое" },
  });

  // მარაგით
  await db.collection("products").doc("p1").set({
    slug: "p1",
    sku: "SKU-1",
    categoryId: "teknika",
    title: { ka: "ნივთი", en: "Item", ru: "Товар" },
    price: 60,
    stockQty: 3,
    isActive: true,
    images: ["https://example.com/a.jpg"],
  });

  // მარაგის აღრიცხვის გარეშე
  await db.collection("products").doc("p2").set({
    slug: "p2",
    categoryId: "teknika",
    title: { ka: "მეორე", en: "Second", ru: "Второй" },
    price: 19.99,
    isActive: true,
    images: [],
  });

  // quote კატეგორიაში
  await db.collection("products").doc("q1").set({
    slug: "q1",
    categoryId: "sxva",
    title: { ka: "შეთანხმებით", en: "On request", ru: "По запросу" },
    price: 1000,
    isActive: true,
    images: [],
  });
}

before(() => {
  process.env.FIRESTORE_EMULATOR_HOST = HOST;
  app = initializeApp({ projectId: PROJECT_ID }, `test-${randomUUID()}`);
  db = getFirestore(app);
});

after(async () => {
  await deleteApp(app);
});

beforeEach(async () => {
  await wipe();
  await seed();
});

// ────────────────────────────────────────────────────────────

test("წარმატებული შეკვეთა: მარაგი იჭრება, მრიცხველი იზრდება", async () => {
  const outcome = await createOrder(db, params());
  assert.equal(outcome.kind, "created");
  assert.equal(outcome.orderNumber, "GM26090001");

  const product = await db.collection("products").doc("p1").get();
  assert.equal(product.data()?.stockQty, 1, "3 − 2 = 1");

  const counter = await db.collection("counters").doc("orders").get();
  assert.equal(counter.data()?.value, 1);

  const order = await db.collection("orders").doc(outcome.orderId).get();
  const d = order.data()!;
  assert.equal(d.subtotal, 120);
  /*
    ⚠ 120 ₾ თბილისში უფასოს ზღვარს (150 ₾) ვერ აღწევს, ანუ სტანდარტული
    5 ₾ ერიცხება და თანხა **ცნობილია** — `pending: false`. 2026-09-17-მდე
    აქ უპირობოდ `0 / pending: true` ეწერა და ჩვენსავე გამოქვეყნებულ
    პირობას ეწინააღმდეგებოდა (`content/legal.ts` §3).
  */
  assert.equal(d.deliveryFee, 5);
  assert.equal(d.deliveryFeePending, false);
  assert.equal(d.total, 125, "ჯამი = ნივთები + მიწოდება");
  assert.equal(d.orderStatus, "new");
  assert.equal(d.items[0].sku, "SKU-1", "snapshot ინახავს არტიკულს");
  assert.equal(d.items[0].unitPrice, 60);
  assert.equal(d.items[0].lineTotal, 120);
});

test("განვადება მარაგს ვადით იჭერს", async () => {
  const outcome = await createOrder(db, params());
  assert.equal(outcome.kind, "created");

  const order = await db.collection("orders").doc(outcome.orderId).get();
  const stock = order.data()!.stock;
  assert.equal(stock.state, "reserved");
  assert.equal(stock.reservedUntil, NOW + 24 * 3_600_000);
});

test("კურიერთან გადახდას რეზერვის ვადა არ აქვს", async () => {
  /*
    ⚠ თუ COD-საც ვადას მივცემდით, cron მას 24 საათში „მიტოვებულად"
    გამოაცხადებდა და მარაგს დააბრუნებდა — მაშინ, როცა კურიერი უკვე
    გზაში იქნებოდა.
  */
  const outcome = await createOrder(db, params({ method: "cash_on_delivery" }));
  assert.equal(outcome.kind, "created");

  const order = await db.collection("orders").doc(outcome.orderId).get();
  const stock = order.data()!.stock;
  assert.equal(stock.state, "committed");
  assert.equal(stock.reservedUntil, null);
});

test("იდემპოტენტობა: იმავე გასაღებით მეორე მოთხოვნა არაფერს ცვლის", async () => {
  const p = params();

  const first = await createOrder(db, p);
  const second = await createOrder(db, p);

  assert.equal(first.kind, "created");
  assert.equal(second.kind, "duplicate");
  assert.equal(second.orderId, first.kind === "created" ? first.orderId : "");
  assert.equal(second.orderNumber, "GM26090001");

  const product = await db.collection("products").doc("p1").get();
  assert.equal(product.data()?.stockQty, 1, "მარაგი მეორედ არ მოიჭრა");

  const counter = await db.collection("counters").doc("orders").get();
  assert.equal(counter.data()?.value, 1, "ნომერი მეორედ არ გაიცა");

  const orders = await db.collection("orders").get();
  assert.equal(orders.size, 1);
});

test("მრიცხველი თანმიმდევრულად იზრდება", async () => {
  const a = await createOrder(db, params({ lines: [{ productId: "p1", qty: 1 }] }));
  const b = await createOrder(db, params({ lines: [{ productId: "p1", qty: 1 }] }));
  const c = await createOrder(db, params({ lines: [{ productId: "p2", qty: 1 }] }));

  assert.equal(a.kind === "created" && a.orderNumber, "GM26090001");
  assert.equal(b.kind === "created" && b.orderNumber, "GM26090002");
  assert.equal(c.kind === "created" && c.orderNumber, "GM26090003");
});

test("მარაგზე მეტის შეკვეთა კონფლიქტია და არაფერს წერს", async () => {
  const outcome = await createOrder(db, params({ lines: [{ productId: "p1", qty: 5 }] }));

  assert.equal(outcome.kind, "conflict");
  if (outcome.kind === "conflict") {
    assert.deepEqual(outcome.validation.lines[0].issues, ["qty_reduced"]);
    assert.equal(outcome.validation.lines[0].qty, 3);
  }

  const product = await db.collection("products").doc("p1").get();
  assert.equal(product.data()?.stockQty, 3, "მარაგი ხელუხლებელია");

  const counter = await db.collection("counters").doc("orders").get();
  assert.equal(counter.exists, false, "მრიცხველიც არ შექმნილა");

  const orders = await db.collection("orders").get();
  assert.equal(orders.size, 0);
});

test("quote კატეგორიის ნივთი შეკვეთამდე არ მიდის", async () => {
  const outcome = await createOrder(db, params({ lines: [{ productId: "q1", qty: 1 }] }));

  assert.equal(outcome.kind, "conflict");
  if (outcome.kind === "conflict") {
    assert.deepEqual(outcome.validation.removed, [{ productId: "q1", issue: "quote_only" }]);
  }

  const orders = await db.collection("orders").get();
  assert.equal(orders.size, 0);
});

test("ფასის ცვლილება შეკვეთას აჩერებს", async () => {
  const outcome = await createOrder(
    db,
    params({ lines: [{ productId: "p1", qty: 1, expectedUnitPrice: 55 }] }),
  );

  assert.equal(outcome.kind, "conflict");
  if (outcome.kind === "conflict") {
    assert.deepEqual(outcome.validation.lines[0].issues, ["price_changed"]);
  }

  const orders = await db.collection("orders").get();
  assert.equal(orders.size, 0);
});

test("მარაგის აღრიცხვის გარეშე პროდუქტს ველი არ ეხება", async () => {
  const outcome = await createOrder(db, params({ lines: [{ productId: "p2", qty: 7 }] }));
  assert.equal(outcome.kind, "created");

  const product = await db.collection("products").doc("p2").get();
  assert.equal("stockQty" in (product.data() ?? {}), false, "ველი არ გაჩენილა");

  const order = await db.collection("orders").doc(outcome.orderId).get();
  assert.equal(order.data()?.subtotal, 139.93, "19.99 × 7 დამრგვალებული");
});

test("ორი პარალელური შეკვეთა ბოლო ერთეულზე — მხოლოდ ერთი გადის", async () => {
  /*
    ეს არის ის შემთხვევა, რომლის გამოც ტრანზაქცია საერთოდ არსებობს.
    ცალკეული წაკითხვა-ჩაწერით ორივე მოთხოვნა დაინახავდა „მარაგშია 1"-ს
    და ორივე გაყიდდა ერთსა და იმავე ერთეულს.
  */
  await db.collection("products").doc("p1").update({ stockQty: 1 });

  const [a, b] = await Promise.all([
    createOrder(db, params({ lines: [{ productId: "p1", qty: 1 }] })),
    createOrder(db, params({ lines: [{ productId: "p1", qty: 1 }] })),
  ]);

  const kinds = [a.kind, b.kind].sort();
  assert.deepEqual(kinds, ["conflict", "created"]);

  const product = await db.collection("products").doc("p1").get();
  assert.equal(product.data()?.stockQty, 0);

  const orders = await db.collection("orders").get();
  assert.equal(orders.size, 1);
});

test("წაშლილი პროდუქტი კონფლიქტს იძლევა", async () => {
  await db.collection("products").doc("p1").delete();

  const outcome = await createOrder(db, params({ lines: [{ productId: "p1", qty: 1 }] }));
  assert.equal(outcome.kind, "conflict");
  if (outcome.kind === "conflict") {
    assert.deepEqual(outcome.validation.removed, [{ productId: "p1", issue: "not_found" }]);
  }
});

test("publicToken ყოველ შეკვეთაზე განსხვავებულია", async () => {
  const a = await createOrder(db, params({ lines: [{ productId: "p2", qty: 1 }] }));
  const b = await createOrder(db, params({ lines: [{ productId: "p2", qty: 1 }] }));

  assert.ok(a.kind === "created" && b.kind === "created");
  if (a.kind === "created" && b.kind === "created") {
    assert.notEqual(a.publicToken, b.publicToken);
    assert.match(a.publicToken, /^[0-9a-f]{32}$/);
  }
});

// ── მიწოდების საფასური შეკვეთაში ──

test("თბილისი: უფასოს ზღვრიდან ზემოთ მიწოდება 0-ია და ცნობილი", async () => {
  /*
    p1 60 ₾-ია, ანუ 3 ცალი = 180 ₾ > 150 ₾ ზღვარი.
    მარაგი 3-ია, ანუ სამივე ჯდება.
  */
  const outcome = await createOrder(db, params({ lines: [{ productId: "p1", qty: 3 }] }));
  assert.equal(outcome.kind, "created");

  const d = (await db.collection("orders").doc(outcome.orderId).get()).data()!;
  assert.equal(d.subtotal, 180);
  assert.equal(d.deliveryFee, 0);
  assert.equal(d.deliveryFeePending, false, "უფასო ≠ დასაზუსტებელი");
  assert.equal(d.total, 180);
});

test("რეგიონი: მიწოდება დასაზუსტებელი რჩება", async () => {
  /*
    ⚠ `deliveryFee: 0` + `pending: true` **არ ნიშნავს უფასოს**:
    `content/legal.ts` §3-ით რეგიონზე ღირებულება წონა-გაბარიტით დგინდება
    და ოპერატორი ათანხმებს. ჯამში ის იმიტომ არ შედის, რომ ჯერ არ ვიცით.
  */
  const outcome = await createOrder(
    db,
    params({
      delivery: { region: "kakheti", city: "თელავი", address: "რუსთაველის 5" },
    }),
  );
  assert.equal(outcome.kind, "created");

  const d = (await db.collection("orders").doc(outcome.orderId).get()).data()!;
  assert.equal(d.subtotal, 120);
  assert.equal(d.deliveryFee, 0);
  assert.equal(d.deliveryFeePending, true);
  assert.equal(d.total, 120, "უცნობი თანხა ჯამში არ შედის");
});

test("ბანკს მხოლოდ საქონლის ღირებულება მიაქვს და არა ჯამი", async () => {
  /*
    ⚠ ეს ის ხაზია, რომელზეც ფული დგას. მიწოდება განვადებით არ
    ფინანსდება (`lib/start-payment.ts` → `amount = order.subtotal`),
    ამიტომ 125-ლარიან შეკვეთაზე ბანკში 120 ₾ უნდა წავიდეს.
  */
  const outcome = await createOrder(db, params());
  assert.equal(outcome.kind, "created");

  const d = (await db.collection("orders").doc(outcome.orderId).get()).data()!;

  assert.equal(d.total, 125);
  assert.equal(d.subtotal, 120, "სწორედ ეს ციფრი მიდის კრედოში");
});
