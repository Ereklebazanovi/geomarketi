import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  appendEvent,
  externalOrderCode,
  formatOrderNumber,
  hasEnoughDigits,
  isBankSafeCode,
  isValidIdempotencyKey,
  MAX_EVENT_RAW,
  newPublicToken,
  str,
} from "../lib/orders.ts";
import { MAX_PAYMENT_EVENTS, type PaymentEvent } from "../types/index.ts";

test("formatOrderNumber იძლევა GM + წელი + თვე + რიგითობას", () => {
  const september2026 = new Date(2026, 8, 16);
  assert.equal(formatOrderNumber(1, september2026), "GM26090001");
  assert.equal(formatOrderNumber(42, september2026), "GM26090042");
  assert.equal(formatOrderNumber(9999, september2026), "GM26099999");
});

test("formatOrderNumber 9999-ის შემდეგ ნომერს არ ჭრის", () => {
  // padStart მხოლოდ ლამაზი სიგრძისთვისაა — ზღვარი არ არის
  assert.equal(formatOrderNumber(12345, new Date(2026, 8, 16)), "GM260912345");
});

test("formatOrderNumber იანვარს ნულით ავსებს", () => {
  assert.equal(formatOrderNumber(7, new Date(2027, 0, 3)), "GM27010007");
});

test("ნომერი ბანკისთვის უსაფრთხოა: მხოლოდ ლათინური და ციფრები", () => {
  /*
    ⚠ ეს არ არის ესთეტიკა. იმავე სტრიქონიდან გამოიყვანება კრედოსთვის
    გასაგზავნი `orderCode`, დოკუმენტაცია კი მას „alpha-numeric"-ს უწოდებს.
    დეფისი ან ქვედა ტირე შეიძლება არ გაიაროს და ეს მხოლოდ პირველ ცოცხალ
    განვადებაზე გამოჩნდებოდა.
  */
  for (const seq of [1, 99, 100000]) {
    const number = formatOrderNumber(seq, new Date(2026, 11, 31));
    assert.match(number, /^[A-Za-z0-9]+$/);
    assert.ok(number.length <= 50);
  }
});

test("isValidIdempotencyKey იღებს randomUUID-ს", () => {
  assert.ok(isValidIdempotencyKey(randomUUID()));
});

test("isValidIdempotencyKey აგდებს საშიშ და არასწორ მნიშვნელობებს", () => {
  /*
    გასაღები Firestore-ის დოკუმენტის სახელად გამოიყენება, ანუ ფორმატი
    მკაცრად უნდა შემოწმდეს — თორემ კლიენტს დოკუმენტის გზის არჩევა შეეძლება.
  */
  const rejected = [
    "",
    "short",
    "a/b/c",
    "__proto__",
    "../../etc",
    "-starts-with-dash",
    "x".repeat(65),
    null,
    42,
    undefined,
  ];
  for (const value of rejected) {
    assert.equal(isValidIdempotencyKey(value), false, `მიღებული უნდა არ ყოფილიყო: ${value}`);
  }
});

test("newPublicToken გამოუცნობია და ყოველ ჯერზე ახალი", () => {
  const a = newPublicToken();
  assert.match(a, /^[0-9a-f]{32}$/);

  const seen = new Set<string>();
  for (let i = 0; i < 200; i++) seen.add(newPublicToken());
  assert.equal(seen.size, 200);
});

test("hasEnoughDigits ითვლის მხოლოდ ციფრებს", () => {
  assert.ok(hasEnoughDigits("+995 555 12 34 56"));
  assert.ok(hasEnoughDigits("555123456"));
  assert.equal(hasEnoughDigits("55512345"), false);
  assert.equal(hasEnoughDigits("+995-(--)"), false);
});

test("str ჭრის და ასუფთავებს", () => {
  assert.equal(str("  გიორგი  ", 100), "გიორგი");
  assert.equal(str("x".repeat(50), 10), "x".repeat(10));
  assert.equal(str(42, 10), "");
  assert.equal(str(null, 10), "");
});

// ── ბანკისთვის გასაგზავნი კოდი ──

test("externalOrderCode მცდელობის ნომერს ამატებს", () => {
  assert.equal(externalOrderCode("GM26090042", 1), "GM26090042A1");
  assert.equal(externalOrderCode("GM26090042", 2), "GM26090042A2");
  assert.equal(externalOrderCode("GM26090042", 12), "GM26090042A12");
});

test("externalOrderCode არასწორ ნომერს პირველ მცდელობად თვლის", () => {
  assert.equal(externalOrderCode("GM26090042", 0), "GM26090042A1");
  assert.equal(externalOrderCode("GM26090042", -3), "GM26090042A1");
  assert.equal(externalOrderCode("GM26090042", Number.NaN), "GM26090042A1");
  assert.equal(externalOrderCode("GM26090042", 2.7), "GM26090042A2");
});

test("კოდი ბანკისთვის უსაფრთხო რჩება ყველა მცდელობაზე", () => {
  /*
    ⚠ კრედო `orderCode`-ს „alpha-numeric"-ს უწოდებს და 50 სიმბოლოთი ზღუდავს.
    `A` პრეფიქსი მცდელობას რიგითობისგან მიჯნავს: `GM260900421` ორაზროვანი
    იქნებოდა — 42-ე შეკვეთის პირველი მცდელობა თუ 421-ე შეკვეთა?
  */
  for (const attempt of [1, 9, 99]) {
    const code = externalOrderCode(formatOrderNumber(42, new Date(2026, 8, 16)), attempt);
    assert.ok(isBankSafeCode(code), code);
  }
});

test("isBankSafeCode დეფისსა და ქვედა ტირეს არ უშვებს", () => {
  assert.equal(isBankSafeCode("GM26090042A1"), true);
  assert.equal(isBankSafeCode("GM-2609-0042"), false);
  assert.equal(isBankSafeCode("ORDER_001"), false);
  assert.equal(isBankSafeCode(""), false);
  assert.equal(isBankSafeCode("X".repeat(51)), false);
});

// ── გადახდის ისტორია ──

function event(at: number, note = ""): PaymentEvent {
  return { at, status: "pending", source: "poll", note };
}

test("appendEvent ბოლოში ამატებს", () => {
  const events = appendEvent([event(1)], event(2, "მეორე"));
  assert.equal(events.length, 2);
  assert.equal(events[1].note, "მეორე");
});

test("appendEvent ისტორიას ზღვარზე ჭრის და ბოლოებს ინახავს", () => {
  /*
    Firestore-ის დოკუმენტის ზღვარი 1 MB-ია. პოლინგი ყოველ გაშვებაზე
    ჩანაწერს ამატებს, ანუ ზღვრის გარეშე დოკუმენტი დროთა განმავლობაში
    გაიზრდებოდა და ერთ დღეს ჩაწერა უბრალოდ შეწყდებოდა.
  */
  let events: PaymentEvent[] = [];
  for (let i = 0; i < MAX_PAYMENT_EVENTS + 10; i++) {
    events = appendEvent(events, event(i));
  }

  assert.equal(events.length, MAX_PAYMENT_EVENTS);
  assert.equal(events[events.length - 1].at, MAX_PAYMENT_EVENTS + 9, "ბოლო ჩანაწერი რჩება");
  assert.equal(events[0].at, 10, "ყველაზე ძველი ცვივა");
});

test("appendEvent ნედლ პასუხს ჭრის", () => {
  /*
    ბანკის შეცდომა შეიძლება მთელი HTML გვერდი აღმოჩნდეს. დიაგნოსტიკისთვის
    დასაწყისი ყოველთვის საკმარისია.
  */
  const huge = "x".repeat(MAX_EVENT_RAW + 5000);
  const [stored] = appendEvent([], { ...event(1), raw: huge });
  assert.equal(stored.raw?.length, MAX_EVENT_RAW);
});

test("appendEvent ცარიელ raw-ს ველად არ ამატებს", () => {
  const [stored] = appendEvent([], event(1));
  assert.equal("raw" in stored, false);
});
