import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildOrdersCsv,
  csvCell,
  EXPORT_HEADER,
  exportFileName,
  formatTbilisiMoment,
  MAX_EXPORT_DAYS,
  orderToRow,
  parseTbilisiDay,
  resolveExportRange,
} from "../lib/order-export.ts";
import type { Order, OrderPayment } from "../types/index.ts";

/*
  ⚠ ბაზას არ ეხება: ექსპორტის ლოგიკა `Order[]`-ზე მუშაობს, წაკითხვა
  route-შია. სწორედ ამიტომ ეს ტესტები კვოტას არ ხარჯავს.
*/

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
    delivery: { region: "tbilisi", city: "თბილისი", address: "ვაჟა-ფშაველას 1" },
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
  assert.notEqual(index, -1, `სვეტი „${header}" არ არსებობს`);
  return orderToRow(order)[index];
}

// ── სტრუქტურა ──

test("სტრიქონი და სათაური ერთი სიგრძისაა", () => {
  assert.equal(orderToRow(makeOrder()).length, EXPORT_HEADER.length);
});

test("CSV: BOM, \\r\\n და სათაური პირველ ხაზზე", () => {
  const csv = buildOrdersCsv([makeOrder()]);

  assert.ok(csv.startsWith("﻿"), "BOM-ის გარეშე Excel ქართულს აფუჭებს");
  const lines = csv.slice(1).split("\r\n");
  assert.equal(lines[0], EXPORT_HEADER.join(","));
  assert.ok(lines[1].startsWith("GM26090002,2026-09-27 14:05,"));
  assert.equal(lines.at(-1), "", "ფაილი ხაზის გადატანით მთავრდება");
});

test("ცარიელი პერიოდი: მხოლოდ სათაური", () => {
  assert.equal(buildOrdersCsv([]), `﻿${EXPORT_HEADER.join(",")}\r\n`);
});

// ── უჯრები ──

test("ფორმულით დაწყებული ტექსტი ტექსტად რჩება", () => {
  assert.equal(csvCell("=1+1"), "'=1+1");
  assert.equal(csvCell("+995"), "'+995");
  assert.equal(csvCell("-2"), "'-2");
  assert.equal(csvCell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(
    csvCell('=HYPERLINK("http://x","y")'),
    `"'=HYPERLINK(""http://x"",""y"")"`,
    "ინექციაც ნეიტრალიზდება და ბრჭყალებიც სწორად ორმაგდება",
  );
});

test("მძიმე, ბრჭყალი და ხაზის გადატანა უჯრას არ ანგრევს", () => {
  assert.equal(csvCell("ვაჟა-ფშაველას 1, ბ. 5"), '"ვაჟა-ფშაველას 1, ბ. 5"');
  assert.equal(csvCell('სახლი "ა"'), '"სახლი ""ა"""');
  assert.equal(csvCell("ხაზი 1\nხაზი 2"), '"ხაზი 1\nხაზი 2"');
});

test("რიცხვი არ იცვლება, ცარიელი ცარიელია", () => {
  assert.equal(csvCell(26.97), "26.97");
  assert.equal(csvCell(-5), "-5", "რიცხვს მხოლოდ ჩვენი კოდი წერს");
  assert.equal(csvCell(null), "");
  assert.equal(csvCell(Number.NaN), "");
  assert.equal(csvCell(""), "");
});

// ── დრო ──

test("დრო თბილისისაა და არა სერვერის", () => {
  assert.equal(formatTbilisiMoment(SEPT_27_1405), "2026-09-27 14:05");
  /* 22:30 UTC უკვე მომდევნო დღეა თბილისში — UTC-ზე ის წინა დღეზე ჩაიწერებოდა */
  assert.equal(formatTbilisiMoment(Date.UTC(2026, 8, 26, 22, 30)), "2026-09-27 02:30");
  assert.equal(formatTbilisiMoment(0), "");
});

test("parseTbilisiDay: შუაღამე თბილისით", () => {
  assert.equal(parseTbilisiDay("2026-09-27"), Date.UTC(2026, 8, 26, 20, 0));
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

test("ფაილის სახელი ლათინურია", () => {
  assert.equal(
    exportFileName({ from: "2026-09-01", to: "2026-09-30" }),
    "geomarti-orders_2026-09-01_2026-09-30.csv",
  );
});

// ── შიგთავსი ──

test("ძირითადი სვეტები", () => {
  const o = makeOrder();
  assert.equal(cell(o, "შეკვეთა"), "GM26090002");
  assert.equal(cell(o, "შეკვეთის სტატუსი"), "დადასტურებული");
  assert.equal(cell(o, "გადახდის მეთოდი"), "განვადება");
  assert.equal(cell(o, "პროვაიდერი"), "კრედო ბანკი");
  assert.equal(cell(o, "გადახდის სტატუსი"), "თანხა ჩაირიცხა");
  assert.equal(cell(o, "ბანკის კოდი"), "GM26090002A1");
  assert.equal(cell(o, "რეგიონი"), "თბილისი");
  assert.equal(cell(o, "პროდუქცია"), "DW-45 ჭურჭლის სარეცხი მანქანა × 1");
  assert.equal(cell(o, "ერთეული"), 1);
  assert.equal(cell(o, "ჯამი (₾)"), 899);
  assert.equal(cell(o, "ბანკში დარეგისტრირებული (₾)"), 899);
});

test("ტელეფონი ჯგუფებად — Excel მას რიცხვად არ აქცევს", () => {
  assert.equal(cell(makeOrder(), "ტელეფონი"), "555 12 34 56");
});

test("საკომისიო: ჩარიცხულზე ლარებში და პროცენტში", () => {
  const o = makeOrder();
  assert.equal(cell(o, "საკომისიო (%)"), 3, "0.03 × 100 მცურავ ნარჩენს არ ტოვებს");
  assert.equal(cell(o, "საკომისიო (₾)"), 26.97);
});

test("საკომისიო: ხელმოწერილზეც ითვლება", () => {
  assert.equal(cell(makeOrder({}, { status: "committed", providerStatus: 12 }), "საკომისიო (₾)"), 26.97);
});

test("საკომისიო: დაუსრულებელ და უარყოფილ განაცხადზე არ ჩანს", () => {
  for (const status of ["pending", "approved", "declined", "cancelled", "expired"] as const) {
    assert.equal(
      cell(makeOrder({}, { status }), "საკომისიო (₾)"),
      null,
      `${status}: ბუღალტერი არარსებულ ხარჯს დაინახავდა`,
    );
  }
});

test("საკომისიო: მიწოდება ფუძეში არ შედის", () => {
  const o = makeOrder({ subtotal: 100, deliveryFee: 10, total: 110 }, { providerAmount: 100 });
  assert.equal(cell(o, "საკომისიო (₾)"), 3);
});

test("კურიერთან გადახდა: პროვაიდერი და საკომისიო ცარიელია", () => {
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
  assert.equal(cell(o, "პროვაიდერი"), "");
  assert.equal(cell(o, "ბანკის კოდი"), "");
  assert.equal(cell(o, "საკომისიო (%)"), null);
  assert.equal(cell(o, "საკომისიო (₾)"), null);
  assert.equal(cell(o, "ბანკში დარეგისტრირებული (₾)"), null);
  assert.equal(cell(o, "გადახდის სტატუსი"), "მიმდინარეობს განხილვა");
});

test("ბანკს ჩანაწერი არ აქვს — „განხილვაში“ არ ეწერება", () => {
  /* `GM26090001`-ის გაკვეთილი: `pending` ბანკის კოდის გარეშე სხვა რამეს ნიშნავს */
  const o = makeOrder({}, { status: "pending", providerStatus: null, providerAmount: null });
  assert.equal(cell(o, "გადახდის სტატუსი"), "ბანკს განაცხადი არ მიუღია");
});

test("ცარიელი რეგიონი ცარიელად რჩება და თბილისად არ ითვლება", () => {
  const o = makeOrder({ delivery: { region: "", city: "", address: "" } });
  assert.equal(cell(o, "რეგიონი"), "");
});

test("მიწოდება დასაზუსტებელია", () => {
  assert.equal(cell(makeOrder({ deliveryFeePending: true }), "მიწოდება დასაზუსტებელია"), "კი");
  assert.equal(cell(makeOrder(), "მიწოდება დასაზუსტებელია"), "");
});

test("რამდენიმე ნივთი ერთ უჯრაში", () => {
  const base = makeOrder();
  const o = makeOrder({
    items: [
      base.items[0],
      { ...base.items[0], sku: "", title: { ka: "", en: "Filter", ru: "" }, qty: 2 },
    ],
  });
  assert.equal(cell(o, "პროდუქცია"), "DW-45 ჭურჭლის სარეცხი მანქანა × 1; Filter × 2");
  assert.equal(cell(o, "ერთეული"), 3);
});

test("მყიდველის ტექსტში ფორმულა ფაილში ტექსტად ჩადის", () => {
  const o = makeOrder({
    customer: { ...makeOrder().customer, name: "=cmd|'/C calc'!A0" },
  });
  const csv = buildOrdersCsv([o]);
  assert.ok(csv.includes(",'=cmd|'/C calc'!A0,"));
});
