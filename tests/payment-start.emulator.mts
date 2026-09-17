/**
 * გადახდის დაწყების ლოგიკა — ემულატორზე, **ჩანაცვლებული პროვაიდერით**.
 *
 * გაშვება:  npm run test:emulator
 *
 * ⚠ ბანკს არც ერთი ზარი არ მიდის. `PaymentProvider` ინტერფეისია, ამიტომ
 * ტესტი მის ნაცვლად საკუთარ იმპლემენტაციას აწვდის — ზუსტად ამისთვის
 * გამოიყოფა კონტრაქტი. `startPayment`-ს არ იცის, ვინ არის მეორე მხარეს.
 *
 * ⚠ Firestore ლოკალური ემულატორია (`demo-geomarti`), პროდაქშენის კვოტის
 * ხარჯი — ნული.
 */

import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { FIRST_POLL_DELAY_MS, startPayment } from "../lib/start-payment.ts";
import { PaymentProviderError } from "../lib/payments/errors.ts";
import { MAX_EVENT_RAW } from "../lib/orders.ts";
import type { Order, PaymentMethod, PaymentProvider, PaymentStatus } from "../types/index.ts";

const PROJECT_ID = "demo-geomarti";
const HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const NOW = new Date(2026, 8, 16, 12, 0, 0).getTime();

let app: App;
let db: Firestore;

/** ჩანაცვლებული პროვაიდერი — ითვლის გამოძახებებს და პასუხს თვითონ კარნახობს. */
function stubProvider(options: {
  redirectUrl?: string;
  raw?: string;
  fail?: Error;
} = {}) {
  const state = { calls: 0, lastCode: "", lastAmount: 0 };

  const provider: PaymentProvider = {
    id: "credo",
    method: "installment",
    supports: () => true,
    async createPayment(input) {
      state.calls++;
      state.lastCode = input.externalOrderCode;
      state.lastAmount = input.amount;
      if (options.fail) throw options.fail;
      return {
        redirectUrl: options.redirectUrl ?? "https://ganvadeba.test/installment/1",
        externalOrderCode: input.externalOrderCode,
        raw: options.raw ?? '{"status":200,"data":{"URL":"https://ganvadeba.test/installment/1"}}',
      };
    },
    async fetchStatus() {
      return { status: "pending", providerStatus: null, raw: "" };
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

/** მინიმალური შეკვეთა — მხოლოდ ის ველები, რომლებსაც `startPayment` კითხულობს. */
async function makeOrder(
  overrides: {
    method?: PaymentMethod;
    status?: PaymentStatus;
    redirectUrl?: string | null;
    externalOrderCode?: string | null;
    attempts?: unknown[];
  } = {},
): Promise<string> {
  const ref = db.collection("orders").doc();
  await ref.set({
    orderNumber: "GM26090042",
    publicToken: "t".repeat(32),
    idempotencyKey: randomUUID(),
    items: [],
    subtotal: 120,
    deliveryFee: 0,
    deliveryFeePending: true,
    total: 120,
    orderStatus: "new",
    payment: {
      method: overrides.method ?? "installment",
      providerId: null,
      status: overrides.status ?? "pending",
      externalOrderCode: overrides.externalOrderCode ?? null,
      providerStatus: null,
      redirectUrl: overrides.redirectUrl ?? null,
      feeRate: 0,
      checkedAt: null,
      pollNextAt: null,
      attempts: overrides.attempts ?? [],
      events: [],
    },
    stock: { state: "reserved", reservedUntil: NOW + 86_400_000, changedAt: NOW },
    createdAt: NOW,
    updatedAt: NOW,
  });
  return ref.id;
}

async function readPayment(orderId: string): Promise<Order["payment"]> {
  const snap = await db.collection("orders").doc(orderId).get();
  return snap.data()!.payment as Order["payment"];
}

before(() => {
  process.env.FIRESTORE_EMULATOR_HOST = HOST;
  app = initializeApp({ projectId: PROJECT_ID }, `payment-${randomUUID()}`);
  db = getFirestore(app);
});

after(async () => {
  await deleteApp(app);
});

beforeEach(async () => {
  await wipe();
});

// ────────────────────────────────────────────────────────────

test("წარმატება: ბმული, კოდი და ისტორია ჩაიწერება", async () => {
  const orderId = await makeOrder();
  const { provider, state } = stubProvider();

  const result = await startPayment(db, orderId, () => provider, NOW);

  assert.equal(result.kind, "redirect");
  if (result.kind === "redirect") {
    assert.equal(result.reused, false);
    assert.equal(result.externalOrderCode, "GM26090042A1");
  }

  assert.equal(state.calls, 1);
  assert.equal(state.lastCode, "GM26090042A1");
  assert.equal(state.lastAmount, 120, "ბანკს მხოლოდ საქონლის ჯამი მიაქვს");

  const payment = await readPayment(orderId);
  assert.equal(payment.providerId, "credo");
  assert.equal(payment.externalOrderCode, "GM26090042A1");
  assert.equal(payment.redirectUrl, "https://ganvadeba.test/installment/1");
  assert.equal(payment.status, "pending");
  assert.equal(payment.attempts.length, 1);
  assert.equal(payment.attempts[0].amount, 120);
  assert.equal(payment.attempts[0].providerId, "credo");
  assert.equal(payment.events.length, 1);
  assert.ok(payment.events[0].raw?.includes("URL"), "ნედლი პასუხი ინახება");
});

test("პოლინგი 30 წუთზე ადრე არ იწყება", async () => {
  /*
    დოკუმენტაცია ითხოვს 30 წუთის ლოდინს ინიციაციიდან. უფრო ადრე კითხვა
    მხოლოდ `no data`-ს დააბრუნებდა და ზარებს ტყუილად დახარჯავდა.
  */
  const orderId = await makeOrder();
  const { provider } = stubProvider();

  await startPayment(db, orderId, () => provider, NOW);

  const payment = await readPayment(orderId);
  assert.equal(payment.pollNextAt, NOW + FIRST_POLL_DELAY_MS);
  assert.equal(FIRST_POLL_DELAY_MS, 30 * 60_000);
});

test("არსებული ბმული ხელახლა გამოიყენება — მეორე განაცხადი არ იქმნება", async () => {
  /*
    ⚠ ეს ყველაზე მნიშვნელოვანი დაცვაა ამ ფაილში. კლიენტი გვერდს რომ
    განაახლოს, ბანკში მეორე საკრედიტო განაცხადი დაებადებოდა — მისთვის
    ზედმეტი მოთხოვნა, კაბინეტში კი ორი ჩანაწერი ერთსა და იმავე შეკვეთაზე.
  */
  const orderId = await makeOrder();
  const { provider, state } = stubProvider();

  await startPayment(db, orderId, () => provider, NOW);
  const second = await startPayment(db, orderId, () => provider, NOW + 1000);

  assert.equal(second.kind, "redirect");
  if (second.kind === "redirect") assert.equal(second.reused, true);

  assert.equal(state.calls, 1, "პროვაიდერი მეორედ არ გამოძახებულა");

  const payment = await readPayment(orderId);
  assert.equal(payment.attempts.length, 1);
  assert.equal(payment.events.length, 1);
});

test("კურიერთან გადახდას პროვაიდერი არ სჭირდება", async () => {
  const orderId = await makeOrder({ method: "cash_on_delivery" });
  const { provider, state } = stubProvider();

  const result = await startPayment(db, orderId, () => provider, NOW);

  assert.equal(result.kind, "not_needed");
  assert.equal(state.calls, 0);

  const payment = await readPayment(orderId);
  assert.equal(payment.redirectUrl, null);
  assert.equal(payment.events.length, 0, "ჩანაწერი არ გაჩენილა");
});

test("პროვაიდერის არარსებობა შეკვეთას არ აფუჭებს", async () => {
  const orderId = await makeOrder();

  const result = await startPayment(db, orderId, () => null, NOW);

  assert.equal(result.kind, "unavailable");

  const payment = await readPayment(orderId);
  assert.equal(payment.redirectUrl, null);
  assert.equal(payment.attempts.length, 0);
});

test("დასრულებულ გადახდას ხელახლა არ ვიწყებთ", async () => {
  const orderId = await makeOrder({ status: "settled" });
  const { provider, state } = stubProvider();

  const result = await startPayment(db, orderId, () => provider, NOW);

  assert.equal(result.kind, "unavailable");
  assert.equal(state.calls, 0);
});

test("ჩავარდნა ისტორიაში იწერება, სტატუსი უარად არ იქცევა", async () => {
  /*
    ⚠ სტატუსი `pending` რჩება და არა `declined`: ბანკმა უარი არ უთქვამს —
    ჩვენ ვერ შევძელით მოთხოვნის დასრულება. `declined` მარაგს დააბრუნებდა
    და შეკვეთას უსამართლოდ დახურავდა.
  */
  const orderId = await makeOrder();
  const { provider, state } = stubProvider({
    fail: new PaymentProviderError("ბმული არ დაბრუნდა", '{"status":400,"errors":["check"]}', 400),
  });

  const result = await startPayment(db, orderId, () => provider, NOW);

  assert.equal(result.kind, "failed");
  assert.equal(state.calls, 1);

  const payment = await readPayment(orderId);
  assert.equal(payment.status, "pending");
  assert.equal(payment.redirectUrl, null);

  /*
    ⚠ ჩავარდნილი მცდელობაც ინახება: ჩვენ არ ვიცით, ბანკმა ჩანაწერი შექმნა
    თუ არა. `redirectUrl: null` ნიშნავს „კოდი გაიგზავნა, ბმული არ მივიღეთ".
  */
  assert.equal(payment.attempts.length, 1);
  assert.equal(payment.attempts[0].externalOrderCode, "GM26090042A1");
  assert.equal(payment.attempts[0].redirectUrl, null);
  assert.equal(payment.events.length, 1);
  assert.ok(payment.events[0].raw?.includes("check"), "ბანკის ნედლი პასუხი ინახება");
  assert.ok(payment.events[0].note?.includes("ჩავარდა"));
});

test("ჩავარდნის შემდეგ მეორე მცდელობას ახალი კოდი აქვს", async () => {
  /*
    ⚠ კრედო `orderCode`-ის განმეორებაზე `duplicated data`-ს აბრუნებს.
    თუ ხელახლა იმავე კოდს გავაგზავნიდით, მეორე მცდელობა საერთოდ ვერ
    დაიწყებოდა.
  */
  const orderId = await makeOrder();

  const failing = stubProvider({ fail: new PaymentProviderError("ჩავარდა", "{}") });
  await startPayment(db, orderId, () => failing.provider, NOW);

  const working = stubProvider();
  const second = await startPayment(db, orderId, () => working.provider, NOW + 5000);

  assert.equal(second.kind, "redirect");
  if (second.kind === "redirect") assert.equal(second.externalOrderCode, "GM26090042A2");

  const payment = await readPayment(orderId);
  assert.equal(payment.attempts.length, 2, "ჩავარდნილი მცდელობაც ჟურნალშია");
  assert.equal(payment.attempts[0].externalOrderCode, "GM26090042A1");
  assert.equal(payment.attempts[0].redirectUrl, null);
  assert.equal(payment.attempts[1].externalOrderCode, "GM26090042A2");
  assert.ok(payment.attempts[1].redirectUrl);
  assert.equal(payment.events.length, 2, "ორივე მცდელობა ისტორიაშია");
});

test("გიგანტური ნედლი პასუხი იჭრება", async () => {
  const orderId = await makeOrder();
  const { provider } = stubProvider({ raw: "x".repeat(MAX_EVENT_RAW + 10_000) });

  await startPayment(db, orderId, () => provider, NOW);

  const payment = await readPayment(orderId);
  assert.equal(payment.events[0].raw?.length, MAX_EVENT_RAW);
});

test("არარსებული შეკვეთა შეცდომას აბრუნებს და არ ვარდება", async () => {
  const { provider } = stubProvider();
  const result = await startPayment(db, "no-such-order", () => provider, NOW);
  assert.equal(result.kind, "failed");
});

// ── ხელახალი მცდელობა პანელიდან (`force`) ──

test("force: ახალი კოდი და ახალი ბმული, ძველი მცდელობა რჩება", async () => {
  /*
    ⚠ სცენარი ცოცხალია და არა თეორიული. 2026-09-17-ს, პირველივე ნამდვილ
    შეკვეთაზე, კრედომ თანხმობის ეკრანზე დააბრუნა
    `NOTIFICATIONS.ORDER_IS_ALREADY_RECEIVED`, სტატუსის API კი 36 წუთის
    შემდეგაც `404 no data` — ბმული მკვდარი აღმოჩნდა. ერთადერთი გამოსავალი
    ახალი `orderCode`-ია.
  */
  const orderId = await makeOrder();
  const { provider, state } = stubProvider();

  await startPayment(db, orderId, () => provider, NOW);
  const retry = await startPayment(db, orderId, () => provider, NOW + 1000, {
    force: true,
    source: "admin",
  });

  assert.equal(retry.kind, "redirect");
  if (retry.kind === "redirect") {
    assert.equal(retry.reused, false);
    assert.equal(retry.externalOrderCode, "GM26090042A2", "მეორე მცდელობას A2 აქვს");
  }

  assert.equal(state.calls, 2, "პროვაიდერი მეორედ გამოიძახა");

  const payment = await readPayment(orderId);
  assert.equal(payment.attempts.length, 2, "ძველი მცდელობა ისტორიაში რჩება");
  assert.equal(payment.attempts[0].externalOrderCode, "GM26090042A1");
  assert.equal(payment.attempts[1].externalOrderCode, "GM26090042A2");
  assert.equal(payment.externalOrderCode, "GM26090042A2", "აქტიური კოდი განახლდა");
  assert.equal(payment.events.at(-1)!.source, "admin", "ჩანაწერი პანელიდანაა");
});

test("force: ცოცხალ განაცხადზე ახალი მცდელობა აკრძალულია", async () => {
  /*
    ⚠ ეს დაცვა ფულზე დგას. `approved` ნიშნავს, რომ ბანკმა კრედიტი უკვე
    დაამტკიცა, `committed` — რომ ხელშეკრულება ხელმოწერილია. მეორე
    განაცხადი ერთსა და იმავე ადამიანზე ორ საკრედიტო ჩანაწერს შექმნიდა.
  */
  for (const status of ["approved", "committed"] as const) {
    const orderId = await makeOrder({
      status,
      redirectUrl: "https://ganvadeba.test/installment/1",
      externalOrderCode: "GM26090042A1",
    });
    const { provider, state } = stubProvider();

    const result = await startPayment(db, orderId, () => provider, NOW, { force: true });

    assert.equal(result.kind, "unavailable", `${status}: უარი უნდა თქვას`);
    assert.equal(state.calls, 0, `${status}: ბანკს ზარი არ წასულა`);
  }
});

test("force: დასრულებულ გადახდაზე ახალი მცდელობა აკრძალულია", async () => {
  const orderId = await makeOrder({
    status: "cancelled",
    redirectUrl: "https://ganvadeba.test/installment/1",
    externalOrderCode: "GM26090042A1",
  });
  const { provider, state } = stubProvider();

  const result = await startPayment(db, orderId, () => provider, NOW, { force: true });

  assert.equal(result.kind, "unavailable");
  assert.equal(state.calls, 0);
});

test("force: კურიერთან გადახდაზე ბანკს არაფერი ეგზავნება", async () => {
  const orderId = await makeOrder({ method: "cash_on_delivery" });
  const { provider, state } = stubProvider();

  const result = await startPayment(db, orderId, () => provider, NOW, { force: true });

  assert.equal(result.kind, "not_needed");
  assert.equal(state.calls, 0);
});
