import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildOrdersXlsx,
  EXPORT_HEADER,
  exportFileName,
  MAX_EXPORT_DAYS,
  orderToRow,
  parseTbilisiDay,
  resolveExportRange,
} from "../lib/order-export.ts";
import { excelSerial } from "../lib/xlsx.ts";
import type { Order, OrderPayment } from "../types/index.ts";

/*
  ⚠ ბაზას არ ეხება: ექსპორტის ლოგიკა `Order[]`-ზე მუშაობს, წაკითხვა
  route-შია. სწორედ ამიტომ ეს ტესტები კვოტას არ ხარჯავს.
*/

const TBILISI = 4 * 60 * 60 * 1000;

/** 2026-09-27 14:05 თბილისით = 10:05 UTC */
const SEPT_27_1405 = Date.UTC(2026, 8, 27, 10, 5);

function makeOrder(overrides: Partial<Order> = {}, payment: Partial<OrderPayment> = {}): Order {
  return {
    id: "Af1McE1SSM6qe7Pa78iU",
    orderNumber: "GM26090002",
    publicToken: "token",
    idempotencyKey: "key",
    items: [
      {
        productId: "p1",
        slug: "dishwasher",
        sku: "DW-45",
        title: { ka: "ჭურჭლის სარეცხი მანქანა", en: "Dishwasher", ru: "Посудомойка" },
        categoryId: "c1",
        purchaseMode: "cart",
        unitPrice: 899,
        qty: 1,
        lineTotal: 899,
        imageUrl: "",
      },
    ],
    customer: {
      name: "სატესტო მყიდველი",
      phone: "995555123456",
      locale: "ka",
      termsVersion: "2026-09-17",
      termsAcceptedAt: SEPT_27_1405,
    },
    delivery: { region: "imereti", city: "ქუთაისი", address: "რუსთაველის 5" },
    payment: {
      method: "installment",
      providerId: "credo",
      status: "settled",
      externalOrderCode: "GM26090002A1",
      providerStatus: 5,
      providerAmount: 899,
      redirectUrl: null,
      feeRate: 0.03,
      checkedAt: null,
      pollNextAt: null,
      attempts: [],
      events: [],
      ...payment,
    },
    stock: { state: "committed", reservedUntil: null, changedAt: SEPT_27_1405 },
    orderStatus: "confirmed",
    subtotal: 899,
    deliveryFee: 0,
    deliveryFeePending: false,
    total: 899,
    createdAt: SEPT_27_1405,
    updatedAt: SEPT_27_1405,
    ...overrides,
  };
}

/** სვეტის მნიშვნელობა სათაურით — ტესტი სვეტების თანმიმდევრობაზე არ უნდა იყოს მიბმული */
function cell(order: Order, header: string) {
  const index = EXPORT_HEADER.indexOf(header);
  assert.notEqual(index, -1, `სვეტი „${header}“ არ არსებობს`);
  return orderToRow(order)[index];
}

// ── სტრუქტურა ──

test("13 სვეტი — მხოლოდ ის, რაც ბუღალტერს სჭირდება", () => {
  assert.deepEqual(EXPORT_HEADER, [
    "შეკვეთა",
    "თარიღი",
    "სტატუსი",
    "გადახდა",
    "გადახდის სტატუსი",
    "მყიდველი",
    "ტელეფონი",
    "მისამართი",
    "პროდუქცია",
    "საქონელი (₾)",
    "მიწოდება (₾)",
    "ჯამი (₾)",
    "ბანკის საკომისიო (₾)",
  ]);
  assert.equal(orderToRow(makeOrder()).length, EXPORT_HEADER.length);
});

test("ფაილი XLSX-ია (ZIP) და სახელიც .xlsx", () => {
  const file = buildOrdersXlsx([makeOrder()]);
  assert.equal(Buffer.from(file.subarray(0, 4)).toString("hex"), "504b0304");
  assert.equal(
    exportFileName({ from: "2026-09-01", to: "2026-09-30" }),
    "geomarti-orders_2026-09-01_2026-09-30.xlsx",
  );
});

// ── დრო ──

test("თარიღი Excel-ის თარიღია, თბილისის საათით", () => {
  assert.equal(cell(makeOrder(), "თარიღი"), excelSerial(Date.UTC(2026, 8, 27, 14, 5)));
});

test("22:30 UTC უკვე მომდევნო დღეა თბილისში", () => {
  const serial = cell(makeOrder({ createdAt: Date.UTC(2026, 8, 26, 22, 30) }), "თარიღი");
  assert.equal(typeof serial, "number");
  assert.equal(Math.floor(serial as number), Math.floor(excelSerial(Date.UTC(2026, 8, 27))));
});

test("parseTbilisiDay: შუაღამე თბილისით", () => {
  assert.equal(parseTbilisiDay("2026-09-27"), Date.UTC(2026, 8, 27) - TBILISI);
});

test("parseTbilisiDay: არარსებული თარიღი არ გადაიწევა", () => {
  assert.equal(parseTbilisiDay("2026-02-30"), null);
  assert.equal(parseTbilisiDay("2026-13-01"), null);
  assert.equal(parseTbilisiDay("27.09.2026"), null);
  assert.equal(parseTbilisiDay(""), null);
});

// ── პერიოდი ──

test("პერიოდი ორივე დღეს მოიცავს", () => {
  const r = resolveExportRange("2026-09-01", "2026-09-30");
  assert.ok(r.ok);

  const lastMinute = Date.UTC(2026, 8, 30, 19, 59); // 30 სექტემბერი, 23:59 თბილისით
  const nextDay = Date.UTC(2026, 8, 30, 20, 0); // 1 ოქტომბერი, 00:00 თბილისით
  assert.ok(lastMinute < r.range.end, "ბოლო დღის ბოლო წუთი შედის");
  assert.equal(r.range.end, nextDay, "მომდევნო დღე აღარ შედის");
  assert.equal(r.range.start, Date.UTC(2026, 7, 31, 20, 0));
});

test("ერთდღიანი პერიოდი დასაშვებია", () => {
  const r = resolveExportRange("2026-09-27", "2026-09-27");
  assert.ok(r.ok);
  assert.equal(r.range.end - r.range.start, 24 * 60 * 60 * 1000);
});

test("პერიოდის შეცდომები", () => {
  assert.equal(resolveExportRange("2026-09-30", "2026-09-01").ok, false);
  assert.equal(resolveExportRange("", "2026-09-01").ok, false);
  assert.equal(resolveExportRange("2026-09-01", "abc").ok, false);
});

test(`პერიოდი ${MAX_EXPORT_DAYS} დღეზე მეტი არ შეიძლება`, () => {
  assert.equal(resolveExportRange("2025-01-01", "2025-12-31").ok, true, "365 დღე");
  assert.equal(resolveExportRange("2024-01-01", "2024-12-31").ok, true, "ნაკიანი წელი, 366 დღე");
  assert.equal(resolveExportRange("2025-01-01", "2026-01-02").ok, false);
});

// ── შიგთავსი ──

test("ძირითადი სვეტები", () => {
  const o = makeOrder();
  assert.equal(cell(o, "შეკვეთა"), "GM26090002");
  assert.equal(cell(o, "სტატუსი"), "დადასტურებული");
  assert.equal(cell(o, "გადახდა"), "განვადება · კრედო ბანკი");
  assert.equal(cell(o, "გადახდის სტატუსი"), "თანხა ჩაირიცხა");
  assert.equal(cell(o, "ტელეფონი"), "555 12 34 56", "ჯგუფებად — Excel მას რიცხვად არ აქცევს");
  assert.equal(cell(o, "მისამართი"), "იმერეთი, ქუთაისი, რუსთაველის 5");
  assert.equal(cell(o, "პროდუქცია"), "ჭურჭლის სარეცხი მანქანა × 1");
  assert.equal(cell(o, "საქონელი (₾)"), 899);
  assert.equal(cell(o, "ჯამი (₾)"), 899);
});

test("მისამართი: ქალაქი, რომელიც რეგიონს ემთხვევა, ერთხელ იწერება", () => {
  const o = makeOrder({ delivery: { region: "tbilisi", city: "თბილისი", address: "ვაჟა-ფშაველას 1" } });
  assert.equal(cell(o, "მისამართი"), "თბილისი, ვაჟა-ფშაველას 1");
});

test("ცარიელი რეგიონი თბილისად არ ითვლება", () => {
  const o = makeOrder({ delivery: { region: "", city: "", address: "მისამართი" } });
  assert.equal(cell(o, "მისამართი"), "მისამართი");
});

test("მიწოდება: უფასო 0-ია, დასაზუსტებელი — ტექსტი", () => {
  assert.equal(cell(makeOrder(), "მიწოდება (₾)"), 0);
  assert.equal(cell(makeOrder({ deliveryFee: 5, total: 904 }), "მიწოდება (₾)"), 5);
  assert.equal(
    cell(makeOrder({ deliveryFeePending: true }), "მიწოდება (₾)"),
    "შესათანხმებელი",
    "0 უფასოს ნიშნავს — დასაზუსტებელს არ უნდა აერიოს",
  );
});

test("საკომისიო: ჩარიცხულზე და ხელმოწერილზე", () => {
  assert.equal(cell(makeOrder(), "ბანკის საკომისიო (₾)"), 26.97);
  assert.equal(
    cell(makeOrder({}, { status: "committed", providerStatus: 12 }), "ბანკის საკომისიო (₾)"),
    26.97,
  );
});

test("საკომისიო: დაუსრულებელ და უარყოფილ განაცხადზე არ ჩანს", () => {
  for (const status of ["pending", "approved", "declined", "cancelled", "expired"] as const) {
    assert.equal(
      cell(makeOrder({}, { status }), "ბანკის საკომისიო (₾)"),
      null,
      `${status}: ბუღალტერი არარსებულ ხარჯს დაინახავდა`,
    );
  }
});

test("საკომისიო: მიწოდება ფუძეში არ შედის", () => {
  const o = makeOrder({ subtotal: 100, deliveryFee: 10, total: 110 }, { providerAmount: 100 });
  assert.equal(cell(o, "ბანკის საკომისიო (₾)"), 3);
});

test("კურიერთან გადახდა: ბანკი და საკომისიო არ ჩანს", () => {
  const o = makeOrder(
    {},
    {
      method: "cash_on_delivery",
      providerId: null,
      status: "pending",
      externalOrderCode: null,
      providerStatus: null,
      providerAmount: null,
      feeRate: 0,
    },
  );
  assert.equal(cell(o, "გადახდა"), "გადახდა კურიერთან");
  assert.equal(cell(o, "ბანკის საკომისიო (₾)"), null);
  assert.equal(cell(o, "გადახდის სტატუსი"), "მიტანისას", "ბანკი არ ჰყავს — „განხილვა“ არაფერზე მიმდინარეობს");
});

test("ბანკს ჩანაწერი არ აქვს — „განხილვაში“ არ ეწერება", () => {
  /* `GM26090001`-ის გაკვეთილი: `pending` ბანკის კოდის გარეშე სხვა რამეს ნიშნავს */
  const o = makeOrder({}, { status: "pending", providerStatus: null, providerAmount: null });
  assert.equal(cell(o, "გადახდის სტატუსი"), "ბანკს განაცხადი არ მიუღია");
});

test("რამდენიმე ნივთი ერთ უჯრაში", () => {
  const base = makeOrder();
  const o = makeOrder({
    items: [base.items[0], { ...base.items[0], title: { ka: "", en: "Filter", ru: "" }, qty: 2 }],
  });
  assert.equal(cell(o, "პროდუქცია"), "ჭურჭლის სარეცხი მანქანა × 1; Filter × 2");
});
