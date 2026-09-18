import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  appendEvent,
  externalOrderCode,
  formatOrderNumber,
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

/*
  ⚠ ტელეფონის ტესტები `tests/phone.test.mts`-ში გადავიდა, როცა წესი
  `lib/phone.ts`-ში გაერთიანდა (2026-09-17).
*/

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

    ⚠ ჩანაწერები განზრახ **განსხვავებულია** (სხვადასხვა შენიშვნა): იდენტური
    პასუხი ერთ ხაზად იკუმშება და ზღვარამდე ვერასოდეს მივიდოდა.
  */
  let events: PaymentEvent[] = [];
  for (let i = 0; i < MAX_PAYMENT_EVENTS + 10; i++) {
    events = appendEvent(events, event(i, `ცვლილება ${i}`));
  }

  assert.equal(events.length, MAX_PAYMENT_EVENTS);
  assert.equal(events[events.length - 1].at, MAX_PAYMENT_EVENTS + 9, "ბოლო ჩანაწერი რჩება");
  assert.equal(events[0].at, 10, "ყველაზე ძველი ცვივა");
});

test("იდენტური პასუხი ახალ ჩანაწერს არ ქმნის", () => {
  let events = appendEvent([], event(100));
  events = appendEvent(events, event(200));
  events = appendEvent(events, event(300));

  assert.equal(events.length, 1, "სამივე ერთ ხაზშია");
  assert.equal(events[0].at, 100, "`at` პირველ პასუხს ინახავს");
  assert.equal(events[0].lastAt, 300, "`lastAt` ბოლოს");
  assert.equal(events[0].repeats, 3);
});

test("განსხვავებული პასუხი ახალ ჩანაწერს იწყებს", () => {
  let events = appendEvent([], event(100));
  events = appendEvent(events, { ...event(200), status: "approved" });

  assert.equal(events.length, 2);
  assert.equal(events[0].repeats, undefined, "ერთჯერადს მრიცხველი არ სჭირდება");
  assert.equal(events[1].status, "approved");
});

test("ადამიანის შემოწმება ცალკე ჩანაწერად რჩება", () => {
  /*
    ⚠ იგივე პასუხი, სხვა წყარო. ეს მტკიცებულებაა იმისა, რომ კონკრეტულ
    დროს ადამიანმა იკითხა — ავტომატურ ჩანაწერში მისი ჩარევა დაიკარგებოდა.
  */
  let events = appendEvent([], event(100));
  events = appendEvent(events, { ...event(200), source: "admin" });

  assert.equal(events.length, 2);
  assert.equal(events[1].source, "admin");
});

test("ბანკის ნედლი ტექსტის ცვლილება ცალკე ჩანაწერია", () => {
  /*
    ⚠ სტატუსი იგივეა, ტექსტი — არა. შეკუმშვა აქ ბანკის ახალ ინფორმაციას
    (მაგალითად შეცდომის დეტალს) ჩუმად დამალავდა.
  */
  let events = appendEvent([], { ...event(100), raw: '{"status":404}' });
  events = appendEvent(events, { ...event(200), raw: '{"status":500}' });

  assert.equal(events.length, 2);
});

test("ერთფეროვანი პოლინგი პირველ მტკიცებულებას აღარ შლის", () => {
  /*
    ⚠ ეს არის `GM26090001`-ის რეგრესია. 2026-09-17/18-ს პოლინგმა 24 საათში
    32 იდენტური `404 no data` ჩაწერა; ზღვარი 50-ია, ანუ კიდევ რვა საათი და
    პირველი `checkout` ჩანაწერი — ბანკის ორიგინალი პასუხი, დავის
    ერთადერთი მტკიცებულება — ჟურნალიდან ამოვარდებოდა.
  */
  const checkout: PaymentEvent = {
    at: 1,
    status: "pending",
    source: "checkout",
    note: "მცდელობა 1: GM26090001A1",
    raw: '{"redirect":"https://bank.test/x"}',
  };

  let events = appendEvent([], checkout);
  for (let i = 0; i < 200; i++) {
    events = appendEvent(events, { ...event(1000 + i), raw: '{"status":404,"data":"no data"}' });
  }

  assert.equal(events.length, 2, "ორი ხაზი: შექმნა და ერთფეროვანი პოლინგი");
  assert.equal(events[0].note, "მცდელობა 1: GM26090001A1", "ორიგინალი მტკიცებულება ადგილზეა");
  assert.equal(events[1].repeats, 200);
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
