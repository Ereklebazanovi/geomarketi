import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildCheckString,
  orderCheck,
  statusHash,
  type CredoProduct,
} from "../lib/payments/credo/hash.ts";
import {
  DEFAULT_PRICE_MODE,
  payloadTotalTetri,
  toCredoProducts,
} from "../lib/payments/credo/payload.ts";
import { toPaymentStatus } from "../lib/payments/credo/status-map.ts";
import {
  readAmountTetri,
  readOrderHash,
  readRedirectUrl,
  readStatusId,
  type CredoResponse,
} from "../lib/payments/credo/client.ts";
import { credoProvider } from "../lib/payments/credo/index.ts";
import {
  pickProvider,
  providerForPayment,
  REGISTERED_PROVIDER_IDS,
} from "../lib/payments/registry.ts";
import type { OrderItem, PaymentSettings, ProviderSettings } from "../types/index.ts";

/*
  ⚠ ქსელი აქ არ მონაწილეობს. ბანკს ერთი მოთხოვნაც არ მიდის: ჰეშირება,
  payload-ის აწყობა და პასუხების წაკითხვა სუფთა ფუნქციებია.
*/

// ── ჰეშირება: დოკუმენტაციის მაგალითები ──

const DOC_PRODUCTS: CredoProduct[] = [
  { id: "112233", title: "TEST PRODUCT 1", amount: 1, price: 35000, type: 0 },
  { id: "112234", title: "TEST PRODUCT 2", amount: 1, price: 20000, type: 0 },
];
const DOC_SECRET = "secret!@#";

test("buildCheckString ემთხვევა დოკუმენტაციის სტრიქონს", () => {
  assert.equal(
    buildCheckString(DOC_PRODUCTS, DOC_SECRET),
    "112233TEST PRODUCT 11350000112234TEST PRODUCT 21200000secret!@#",
  );
});

test("orderCheck ემთხვევა დოკუმენტაციის შედეგს", () => {
  /*
    ⚠ ეს ტესტი იცავს ინტეგრაციის ყველაზე მყიფე ადგილს. დოკუმენტაციის
    მე-3 გვერდის ფსევდოკოდი პროდუქტზე ცალკე ჰეშირებას გვთავაზობს — თუ
    ვინმე ამ ფაილს ასე „გაასწორებს", ყველა შეკვეთა ჩავარდება.
  */
  assert.equal(orderCheck(DOC_PRODUCTS, DOC_SECRET), "22f7cc3a9f04efa5731b524e812f8e10");
});

test("statusHash ემთხვევა დოკუმენტაციის შედეგს", () => {
  assert.equal(
    statusHash("999999999999", "ORDER_001", DOC_SECRET),
    "8bcb8d7ac37f7ef5a02a166401568677",
  );
});

test("ჰეში თანმიმდევრობაზეა დამოკიდებული", () => {
  const reversed = [DOC_PRODUCTS[1], DOC_PRODUCTS[0]];
  assert.notEqual(orderCheck(reversed, DOC_SECRET), orderCheck(DOC_PRODUCTS, DOC_SECRET));
});

test("ქართული დასახელება ჰეშში UTF-8-ით ჩაჯდება", () => {
  // ცოცხალ API-ზე გადამოწმებულია 2026-09-16
  const products: CredoProduct[] = [
    { id: "GMTEST1", title: "სატესტო პროდუქტი ქართულად", amount: 2, price: 6000, type: 0 },
  ];
  const str = buildCheckString(products, "x");
  assert.equal(Buffer.from(str, "utf8").subarray(7, 10).toString("hex"), "e183a1");
  assert.match(orderCheck(products, "x"), /^[0-9a-f]{32}$/);
});

// ── სტატუსების რუკა ──

test("სტატუსების რუკა ემთხვევა დოკუმენტაციას", () => {
  const expected: Record<number, string> = {
    10: "action_required",
    11: "action_required",
    2: "pending",
    9: "pending",
    13: "pending",
    14: "pending",
    3: "approved",
    4: "approved",
    12: "committed",
    5: "settled",
    6: "declined",
    7: "cancelled",
  };
  for (const [id, status] of Object.entries(expected)) {
    assert.equal(toPaymentStatus(Number(id)), status, `სტატუსი ${id}`);
  }
});

test("სტატუსი 12 არის გაგზავნის ნიშანი და არა 5", () => {
  /*
    განვადებაში ფული საქონლის გაგზავნის *შემდეგ* ირიცხება. თუ გაგზავნას
    სტატუს 5-ს დავაცდიდით, ორივე მხარე მეორეს დაელოდებოდა და არც ერთი
    შეკვეთა არ დასრულდებოდა.
  */
  assert.equal(toPaymentStatus(12), "committed");
  assert.equal(toPaymentStatus(5), "settled");
});

test("უცნობი სტატუსი pending-ია და არა უარი", () => {
  /*
    `declined` ნაგულისხმევი მარაგს დააბრუნებდა და შეკვეთას გააუქმებდა
    ცოცხალ განაცხადზე. `pending` მხოლოდ იმას ნიშნავს, რომ პოლინგი
    გაგრძელდება და ადამიანი მოასწრებს ჩარევას.
  */
  for (const value of [99, 0, -1, null, undefined, "12", Number.NaN]) {
    assert.equal(toPaymentStatus(value), "pending", `მნიშვნელობა ${String(value)}`);
  }
});

// ── payload ──

function item(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    productId: "p1",
    slug: "p1",
    sku: "SKU-1",
    title: { ka: "მაცივარი", en: "Fridge", ru: "Холодильник" },
    categoryId: "teknika",
    purchaseMode: "cart",
    unitPrice: 60,
    qty: 2,
    lineTotal: 120,
    imageUrl: "",
    ...overrides,
  };
}

test("toCredoProducts ერთეულის ფასს აგზავნის თეთრში", () => {
  const products = toCredoProducts([item()]);
  assert.deepEqual(products, [
    { id: "p1", title: "მაცივარი", amount: 2, price: 6000, type: 0 },
  ]);
  assert.equal(DEFAULT_PRICE_MODE, "per-unit");
});

test("toCredoProducts შეუძლია ხაზის ჯამის რეჟიმიც", () => {
  /*
    ⚠ ეს ის ერთი გადაუწყვეტელი ორაზროვნებაა, რომელზეც ბანკს კითხვა
    გაგზავნილია. პასუხის მიღებისას შესაცვლელია მხოლოდ `DEFAULT_PRICE_MODE`.
  */
  const products = toCredoProducts([item()], "line-total");
  assert.equal(products[0].price, 12000);
  assert.equal(products[0].amount, 2);
});

test("ორი ინტერპრეტაცია სხვადასხვა ჯამს იძლევა", () => {
  const perUnit = toCredoProducts([item()], "per-unit");
  const lineTotal = toCredoProducts([item()], "line-total");

  assert.equal(payloadTotalTetri(perUnit, "per-unit"), 12000);
  // თუ ბანკი `price`-ს ხაზის ჯამად კითხულობს, per-unit payload 60 ₾-ს დააფინანსებდა
  assert.equal(payloadTotalTetri(perUnit, "line-total"), 6000);
  assert.equal(payloadTotalTetri(lineTotal, "line-total"), 12000);
});

test("toCredoProducts ფასს სწორად ამრგვალებს", () => {
  const products = toCredoProducts([item({ unitPrice: 4.35, qty: 1, lineTotal: 4.35 })]);
  assert.equal(products[0].price, 435, "trunc-ით 434 იქნებოდა");
});

test("toCredoProducts დასახელებას ჭრის ჰეშირებამდე", () => {
  const long = "ა".repeat(300);
  const products = toCredoProducts([item({ title: { ka: long, en: "", ru: "" } })]);
  assert.equal(products[0].title.length, 120);
});

test("ცარიელ დასახელებაზე იდენტიფიკატორი ჩაისმება", () => {
  const products = toCredoProducts([item({ title: { ka: "", en: "", ru: "" } })]);
  assert.equal(products[0].title, "p1");
});

// ── პასუხების წაკითხვა ──

function response(raw: string, httpStatus = 200): CredoResponse {
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    json = null;
  }
  return { ok: httpStatus < 400, httpStatus, raw, json };
}

test("readRedirectUrl კითხულობს ცოცხალ პასუხს", () => {
  // ნამდვილი პასუხი 2026-09-16-დან; დოკუმენტაციაში ეს ფორმა არ წერია
  const res = response(
    '{"status":200,"status_message":"REDIRECT_URL","data":{"URL":"https://ganvadeba.credo.ge/installment/4224134","OrderHash":4224134},"errors":[]}',
  );
  assert.equal(readRedirectUrl(res), "https://ganvadeba.credo.ge/installment/4224134");
  assert.equal(readOrderHash(res), 4224134);
});

test("readRedirectUrl არა-JSON და ცარიელ პასუხზე null-ს აბრუნებს", () => {
  assert.equal(readRedirectUrl(response("<br />PHP Fatal error", 500)), null);
  assert.equal(readRedirectUrl(response('{"status":400,"data":null}')), null);
});

test("readStatusId კითხულობს სტატუსის კოდს", () => {
  const ok = response(
    '{"status":200,"message":"success","data":2,"info":{"FirstName":"Name"}}',
  );
  assert.equal(readStatusId(ok), 2);
});

test("readStatusId `no data`-ზე null-ს აბრუნებს", () => {
  /*
    ⚠ ეს უარი არ არის: განაცხადი ბანკის მხარეს ჯერ არ არსებობს, რადგან
    კლიენტს ბმული არ გაუხსნია.
  */
  const missing = response('{"status":404,"message":"no data","data":null,"info":[]}', 404);
  assert.equal(readStatusId(missing), null);
});

// ── supports და რეესტრი ──

function providerSettings(overrides: Partial<ProviderSettings> = {}): ProviderSettings {
  return {
    enabled: true,
    minAmount: 100,
    maxAmount: 12000,
    monthsFrom: 4,
    monthsTo: 24,
    feeRate: 0.03,
    ...overrides,
  };
}

test("supports ზღვრებს იცავს", () => {
  /* ბანკის დადასტურებული პირობები (თინათინ კაპანაძე, 2026-09-17): 100-12 000 ₾ */
  const s = providerSettings();
  assert.equal(credoProvider.supports(500, s), true);
  assert.equal(credoProvider.supports(100, s), true, "ზღვარი ჩათვლითია");
  assert.equal(credoProvider.supports(99.99, s), false);
  assert.equal(credoProvider.supports(12000, s), true);
  assert.equal(credoProvider.supports(12000.01, s), false);
});

test("supports გამორთულ პროვაიდერს არ უშვებს", () => {
  assert.equal(credoProvider.supports(500, providerSettings({ enabled: false })), false);
});

test("ნულოვანი maxAmount ნიშნავს „ზღვარი არ არის“", () => {
  /*
    შეუვსებელი პარამეტრი ყველა შეკვეთას ჩუმად დაბლოკავდა, თუ `maxAmount`
    პირდაპირ შედარებაში მონაწილეობდა.
  */
  const s = providerSettings({ minAmount: 0, maxAmount: 0 });
  assert.equal(credoProvider.supports(1_000_000, s), true);
});

test("supports არასწორ თანხას აგდებს", () => {
  const s = providerSettings();
  for (const amount of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(credoProvider.supports(amount, s), false);
  }
});

function paymentSettings(overrides: Partial<PaymentSettings> = {}): PaymentSettings {
  return {
    methods: { card: false, cash_on_delivery: false, installment: true },
    providers: { credo: providerSettings() },
    stockReservationHours: 24,
    ...overrides,
  };
}

test("pickProvider კრედოს ირჩევს განვადებაზე", () => {
  const provider = pickProvider("installment", 500, paymentSettings());
  assert.equal(provider?.id, "credo");
});

test("pickProvider fail-closed-ია", () => {
  /* მეთოდი გამორთულია */
  assert.equal(
    pickProvider(
      "installment",
      500,
      paymentSettings({ methods: { card: false, cash_on_delivery: false, installment: false } }),
    ),
    null,
  );

  /* პროვაიდერის პარამეტრები საერთოდ არ არსებობს */
  assert.equal(pickProvider("installment", 500, paymentSettings({ providers: {} })), null);

  /* თანხა ზღვრებს გარეთაა */
  assert.equal(pickProvider("installment", 50, paymentSettings()), null);

  /* ამ მეთოდზე პროვაიდერი არ არსებობს */
  assert.equal(
    pickProvider(
      "card",
      500,
      paymentSettings({ methods: { card: true, cash_on_delivery: false, installment: false } }),
    ),
    null,
  );
});

test("რეესტრში ჯერ მხოლოდ კრედოა", () => {
  assert.deepEqual([...REGISTERED_PROVIDER_IDS], ["credo"]);
});

test("სტატუსის შემოწმება ლიმიტზე და ჩამრთველზე არ არის დამოკიდებული", () => {
  /*
    ⚠ 2026-11-17-მდე cron და პანელი `pickProvider`-ით ეძებდა ბანკს. ზედა
    ზღვრის დაბრუნებისას 23 000-იანი, ბანკში უკვე მყოფი შეკვეთა აღარ
    მოწმდებოდა, კრედოს გამორთვისას კი არცერთი. ახალ შეკვეთაზე ლიმიტი
    ისევ მუშაობს (პირველი assert), არსებულზე კი არა.
  */
  const capped = paymentSettings({ providers: { credo: providerSettings({ maxAmount: 12000 }) } });
  assert.equal(pickProvider("installment", 23000, capped), null, "ახალი შეკვეთა: ლიმიტი მოქმედებს");
  assert.equal(providerForPayment({ method: "installment", providerId: "credo" })?.id, "credo");

  // შეკვეთაზე პროვაიდერი ჯერ არ ეწერა: მეთოდით, ისევ ლიმიტების გარეშე
  assert.equal(providerForPayment({ method: "installment", providerId: null })?.id, "credo");

  // ამ მეთოდზე პროვაიდერი საერთოდ არ არსებობს
  assert.equal(providerForPayment({ method: "cash_on_delivery", providerId: null }), null);
});

// ── ბანკის თანხა პასუხიდან ──

test("readAmountTetri კითხულობს ცოცხალ პასუხს", () => {
  /*
    ⚠ `info.Amount` დოკუმენტაციაში **არ არსებობს** — ცოცხალ პასუხში
    აღმოჩნდა (2026-09-17, განაცხადი GMTEST1789644338500). ეს ველი
    გვაძლევს საშუალებას, რომ ბანკის დარეგისტრირებული თანხა ჩვენსას
    შევადაროთ და payload-ის რეგრესია გაგზავნამდე დავიჭიროთ.
  */
  const res = response(
    '{"status":200,"message":"success","data":2,"info":{"FirstName":"ერეკლე","PersonalNumber":"[მოჭრილია]","Amount":20000,"OrderCode":"GMTEST1789644338500","MerchantId":"135224"}}',
  );
  assert.equal(readAmountTetri(res), 20000);
});

test("readAmountTetri ველის არარსებობაზე null-ს აბრუნებს", () => {
  /*
    ⚠ არარსებობა ხარვეზი არ არის: ველი დოკუმენტირებული არ არის და ბანკს
    ნებისმიერ დღეს შეუძლია მისი მოხსნა. `null` ნიშნავს „შედარება
    ამჯერად ვერ მოხერხდა" და არა „შეუსაბამობაა".
  */
  assert.equal(readAmountTetri(response('{"status":200,"data":2,"info":{}}')), null);
  assert.equal(readAmountTetri(response('{"status":404,"message":"no data","info":[]}')), null);
  assert.equal(readAmountTetri(response("<br />PHP error", 500)), null);
  assert.equal(readAmountTetri(response('{"info":{"Amount":"20000"}}')), null, "სტრიქონი არ ჩაითვლება");
});
