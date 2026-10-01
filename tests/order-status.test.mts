/**
 * მდგომარეობის წესები — სუფთა, ბაზის გარეშე.
 *
 * გაშვება:  npm test
 *
 * ⚠ ეს ტესტები იმიტომ არსებობს ცალკე, რომ წესებს **ორი** მომხმარებელი
 * ჰყავს: სერვერი (`lib/change-order-status.ts`) და პანელის ღილაკები
 * (`components/admin/OrderDetail.tsx`). თუ ისინი ერთმანეთს დაშორდნენ,
 * ეკრანი ისეთ ღილაკს დახატავდა, რომელსაც სერვერი უარყოფს.
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  ALLOWED_TRANSITIONS,
  allowedNextStatuses,
  bankHasNoRecord,
  checkTransition,
  hasPaymentConflict,
  isFinalStatus,
  isOrderStatus,
  needsDispatch,
  orderDeleteBlock,
} from "../lib/order-status.ts";
import type { OrderStatus, PaymentStatus } from "../types/index.ts";

const ALL: OrderStatus[] = [
  "new",
  "confirmed",
  "shipped",
  "completed",
  "cancelled",
  "abandoned",
];

test("საბოლოო მდგომარეობებიდან გასასვლელი არ არსებობს", () => {
  for (const status of ["completed", "cancelled", "abandoned"] as const) {
    assert.deepEqual(ALLOWED_TRANSITIONS[status], [], status);
  }
});

test("უკან დაბრუნება არც ერთი გზით არ შეიძლება", () => {
  /*
    ⚠ ისტორია ფულის ისტორიაა: „გაგზავნილიდან" „ახალში" დაბრუნება იმას
    ნიშნავს, რომ ჟურნალი ცრუობს — და სწორედ ის არის ერთადერთი პასუხი
    კითხვაზე „ეს ნივთი გაიგზავნა თუ არა".
  */
  const order: OrderStatus[] = ["new", "confirmed", "shipped", "completed"];

  for (const [i, from] of order.entries()) {
    for (const to of order.slice(0, i)) {
      assert.equal(
        checkTransition(from, to, "cash_on_delivery", "pending").ok,
        false,
        `${from} → ${to}`,
      );
    }
  }
});

test("გადასვლა თავის თავზე დაუშვებელია", () => {
  for (const status of ALL) {
    assert.equal(checkTransition(status, status, "cash_on_delivery", "pending").ok, false, status);
  }
});

test("გაგზავნა: განვადებას ბანკის დადასტურება სჭირდება, კურიერს არა", () => {
  assert.equal(checkTransition("confirmed", "shipped", "installment", "approved").ok, false);
  assert.equal(checkTransition("confirmed", "shipped", "installment", "committed").ok, true);
  assert.equal(checkTransition("confirmed", "shipped", "installment", "settled").ok, true);
  assert.equal(checkTransition("confirmed", "shipped", "card", "pending").ok, false);

  // კურიერთან ფული ნივთთან ერთად მოდის — მისი დაცდა ჩიხია
  assert.equal(checkTransition("confirmed", "shipped", "cash_on_delivery", "pending").ok, true);
});

test("გაუქმება: ხელმოწერილზე აკრძალულია, დამტკიცებულზე — არა", () => {
  /*
    ⚠ ჩვენი გაუქმება კრედოს განაცხადს არ აუქმებს. `committed`-ზე
    ხელშეკრულება ხელმოწერილია და თანხაც ჩაირიცხება — ცალმხრივი გაუქმება
    კლიენტს კრედიტს დაუტოვებდა ნივთის გარეშე.
  */
  assert.equal(checkTransition("new", "cancelled", "installment", "committed").ok, false);
  assert.equal(checkTransition("new", "cancelled", "installment", "settled").ok, false);
  assert.equal(checkTransition("new", "cancelled", "installment", "approved").ok, true);
  assert.equal(checkTransition("new", "cancelled", "cash_on_delivery", "pending").ok, true);
});

test("ღილაკები და სერვერი ერთსა და იმავეს ამბობენ", () => {
  // განვადება განხილვაში: დადასტურება და გაუქმება შეიძლება, გაგზავნა — არა
  assert.deepEqual(allowedNextStatuses("new", "installment", "pending"), [
    "confirmed",
    "cancelled",
  ]);

  // ხელმოწერილი: მხოლოდ წინ
  assert.deepEqual(allowedNextStatuses("confirmed", "installment", "committed"), ["shipped"]);

  // დამტკიცებული, ჯერ ხელმოუწერელი: გაგზავნა ვერ, გაუქმება კი
  assert.deepEqual(allowedNextStatuses("confirmed", "installment", "approved"), ["cancelled"]);

  assert.deepEqual(allowedNextStatuses("cancelled", "installment", "declined"), []);
});

test("მოთხოვნიდან მოსული მნიშვნელობის შემოწმება", () => {
  for (const status of ALL) assert.equal(isOrderStatus(status), true, status);

  assert.equal(isOrderStatus("paid"), false);
  assert.equal(isOrderStatus(""), false);
  assert.equal(isOrderStatus(null), false);
  assert.equal(isOrderStatus(3), false);

  // ⚠ პროტოტიპის ველები ობიექტში „არსებობს" — `in` აქ ხვრელი იქნებოდა
  assert.equal(isOrderStatus("toString"), false);
  assert.equal(isOrderStatus("constructor"), false);
});

// ────────────────────────────────────────────────────────────
// შეუსაბამობა: ფული შემოვიდა, შეკვეთა კი დახურულია
// ────────────────────────────────────────────────────────────

/** ⚠ სრული სია — ახალი სტატუსის დამატებისას ტესტი უნდა გაწითლდეს. */
const PAID: PaymentStatus[] = ["committed", "settled"];
const NOT_PAID: PaymentStatus[] = [
  "pending",
  "action_required",
  "approved",
  "declined",
  "cancelled",
  "expired",
  "refunded",
];

test("ბანერი მხოლოდ ფულიან სტატუსზე ჩნდება დახურულ შეკვეთაზე", () => {
  for (const closed of ["cancelled", "abandoned"] as const) {
    for (const status of PAID) {
      assert.equal(hasPaymentConflict(status, closed), true, `${status} + ${closed}`);
    }

    /*
      ⚠ ეს ნახევარი ტესტისა უფრო მნიშვნელოვანია, ვიდრე პირველი: ჩვეულებრივი
      გაუქმება (`declined`, `expired`) და უკვე მოგვარებული შემთხვევა
      (`cancelled`, `refunded`) ბანერს არ უნდა იწვევდეს. თუ იწვევდა,
      თითქმის ყველა დახურული შეკვეთა წითლად აინთებოდა და მენეჯერი მას
      ერთ კვირაში ვეღარ დაინახავდა.
    */
    for (const status of NOT_PAID) {
      assert.equal(hasPaymentConflict(status, closed), false, `${status} + ${closed}`);
    }
  }
});

test("ღია შეკვეთაზე ბანერი არასოდეს ჩნდება", () => {
  for (const open of ["new", "confirmed", "shipped", "completed"] as const) {
    for (const status of [...PAID, ...NOT_PAID]) {
      assert.equal(hasPaymentConflict(status, open), false, `${status} + ${open}`);
    }
  }
});

test("ხელით დახურვა მხოლოდ იმ სტატუსს ფარავს, რომელზეც დაიდო", () => {
  assert.equal(hasPaymentConflict("committed", "cancelled", "committed"), false, "დაიხურა");

  // ⚠ თანხა მაინც ჩაირიცხა — ეს ახალი ფაქტია და ბანერი უნდა დაბრუნდეს
  assert.equal(hasPaymentConflict("settled", "cancelled", "committed"), true);
  assert.equal(hasPaymentConflict("settled", "cancelled", "settled"), false);

  assert.equal(hasPaymentConflict("committed", "cancelled", null), true);
  assert.equal(hasPaymentConflict("committed", "cancelled", undefined), true);
});

// ────────────────────────────────────────────────────────────
// ბანკს ჩანაწერი არ აქვს — `pending`-ის მეორე მნიშვნელობა
// ────────────────────────────────────────────────────────────

test("ბანკის კოდის არარსებობა განხილვად არ ითვლება", () => {
  /*
    ⚠ `GM26090001`-ის რეგრესია: 32-ვე შემოწმებამ `404 no data` დააბრუნა,
    ეკრანზე კი ერთი დღე-ღამე ეწერა „მიმდინარეობს განხილვა" — პანელშიც და
    მყიდველის საჯარო გვერდზეც.
  */
  assert.equal(bankHasNoRecord("installment", "pending", null), true);
  assert.equal(bankHasNoRecord("installment", "pending", undefined), true);
  assert.equal(bankHasNoRecord("card", "pending", null), true);

  // ბანკმა კოდი დააბრუნა — ანუ განაცხადი მართლა არსებობს
  assert.equal(bankHasNoRecord("installment", "pending", 2), false);
  assert.equal(bankHasNoRecord("installment", "pending", 0), false, "ნული კოდიც კოდია");

  // სხვა სტატუსი ნიშნავს, რომ ბანკს ჩანაწერი უკვე ჰქონდა
  for (const status of ["approved", "committed", "settled", "declined", "expired"] as const) {
    assert.equal(bankHasNoRecord("installment", status, null), false, status);
  }

  // ⚠ კურიერთან გადახდას ბანკი არ ჰყავს — კითხვა აზრს კარგავს
  assert.equal(bankHasNoRecord("cash_on_delivery", "pending", null), false);
});

test("დახურული მდგომარეობა ცხრილიდან გამოდის და ცალკე არ მეორდება", () => {
  for (const status of ["completed", "cancelled", "abandoned"] as const) {
    assert.equal(isFinalStatus(status), true, status);
  }
  for (const status of ["new", "confirmed", "shipped"] as const) {
    assert.equal(isFinalStatus(status), false, status);
  }
});

// ── needsDispatch ──

test("needsDispatch: ხელმოწერილ შეკვეთაზე ნივთი უნდა გაიგზავნოს", () => {
  assert.equal(needsDispatch("committed", "new"), true);
  assert.equal(needsDispatch("committed", "confirmed"), true);
});

test("needsDispatch: `settled`-იც ითვლება — ფული უკვე შემოვიდა", () => {
  /*
    ⚠ ეს ხვრელი 2026-09-21-მდე ღია იყო. ავტოდელივერი ხელმოწერისთანავე
    რთავს გადარიცხვას, პოლინგი კი ყოველ 30 წუთში კითხულობს — ანუ
    სტატუსმა 12-ს შეიძლება გვერდი აუაროს და პირდაპირ 5 დაგვხვდეს.
    მაშინ შეკვეთა „გასაგზავნში" საერთოდ არ ჩნდებოდა: ფული შემოსული,
    ნივთი კი არავის გაუგზავნია.
  */
  assert.equal(needsDispatch("settled", "new"), true);
  assert.equal(needsDispatch("settled", "confirmed"), true);
});

test("needsDispatch: გაგზავნილი შეკვეთა ჩანართიდან გადის", () => {
  assert.equal(needsDispatch("committed", "shipped"), false);
  assert.equal(needsDispatch("settled", "shipped"), false);
  assert.equal(needsDispatch("committed", "completed"), false);
});

test("needsDispatch: ფულის გარეშე არაფერი იგზავნება", () => {
  /*
    ⚠ `approved` ბანკის დამტკიცებაა და არა ხელმოწერა — ამ წერტილში
    კლიენტს ჯერ არაფერზე მოუწერია ხელი და ფულიც არ მოსულა.
  */
  assert.equal(needsDispatch("approved", "new"), false);
  assert.equal(needsDispatch("pending", "new"), false);
  assert.equal(needsDispatch("action_required", "new"), false);
  assert.equal(needsDispatch("declined", "new"), false);
});

test("needsDispatch: გაუქმებული შეკვეთა ჩანართში არ ხვდება — ის წითელი ბანერია", () => {
  /*
    ⚠ ფულიანი გაუქმებული შეკვეთა `hasPaymentConflict`-ის საქმეა და არა
    „გასაგზავნის": იქ ჯერ ადამიანმა უნდა გადაწყვიტოს, რა მოხდეს.
  */
  assert.equal(needsDispatch("settled", "cancelled"), false);
  assert.equal(hasPaymentConflict("settled", "cancelled"), true);
});

// ── orderDeleteBlock ──

const closed = (over: Partial<Parameters<typeof orderDeleteBlock>[0]> = {}) =>
  orderDeleteBlock({
    orderStatus: "cancelled",
    method: "installment",
    paymentStatus: "declined",
    stockState: "released",
    ...over,
  });

test("orderDeleteBlock: უარყოფილი, ვადაგასული და გაუქმებული განაცხადი იშლება", () => {
  assert.equal(closed(), null, "GM26090002: ბანკის უარი → გაუქმებული");
  assert.equal(closed({ orderStatus: "abandoned", paymentStatus: "expired" }), null, "GM26090001");
  assert.equal(closed({ paymentStatus: "cancelled" }), null);
});

test("orderDeleteBlock: გაუქმებული კურიერთან გადახდა იშლება", () => {
  /* COD-ის გადახდა სამუდამოდ `pending` რჩება — ბანკი იქ არ არის */
  assert.equal(closed({ method: "cash_on_delivery", paymentStatus: "pending" }), null);
});

test("orderDeleteBlock: ღია შეკვეთა ჯერ უნდა გაუქმდეს", () => {
  for (const orderStatus of ["new", "confirmed", "shipped"] as const) {
    assert.match(closed({ orderStatus }) ?? "", /ჯერ გააუქმე/, orderStatus);
  }
});

test("orderDeleteBlock: დასრულებული გაყიდვა არასოდეს იშლება", () => {
  assert.match(
    closed({ orderStatus: "completed", method: "cash_on_delivery", paymentStatus: "pending" }) ?? "",
    /გაყიდვაა/,
  );
});

test("orderDeleteBlock: ფულიანი გადახდა გაუქმებულ შეკვეთაზეც არ იშლება", () => {
  /* ეს `hasPaymentConflict`-ის შემთხვევაა — წაშლა მტკიცებულებას გააქრობდა */
  for (const paymentStatus of ["committed", "settled", "refunded"] as const) {
    assert.match(closed({ paymentStatus }) ?? "", /ფინანსური/, paymentStatus);
  }
});

test("orderDeleteBlock: ცოცხალი განაცხადი ბანკში — წაშლა ელოდება", () => {
  /*
    ⚠ გაუქმებულ შეკვეთაზე `approved` ნიშნავს, რომ კლიენტს ჯერ კიდევ
    შეუძლია ხელის მოწერა. წაშლის შემდეგ ამას ვეღარავინ შეამჩნევდა.
  */
  for (const paymentStatus of ["pending", "action_required", "approved"] as const) {
    assert.match(closed({ paymentStatus }) ?? "", /ბანკში განაცხადი/, paymentStatus);
  }
});

test("orderDeleteBlock: დაუბრუნებელი მარაგი წაშლას აჩერებს", () => {
  assert.match(closed({ stockState: "reserved" }) ?? "", /მარაგი/);
  assert.match(closed({ stockState: "committed" }) ?? "", /მარაგი/);
  assert.equal(closed({ stockState: undefined }), null, "ძველ შეკვეთას ველი შეიძლება არ ჰქონდეს");
});
