import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bucketKey,
  bucketLabel,
  bucketsBetween,
  buildReport,
  compareWindowFor,
  isSale,
  orderOutcome,
  percentChange,
  pickGranularity,
  TOP_PRODUCTS,
  type LeadInput,
  type Window,
} from "../lib/sales-analytics.ts";
import { parseTbilisiDay, resolveDayRange, shiftDayKeyByYears } from "../lib/tbilisi-time.ts";
import type { Order, OrderPayment, OrderStatus, PaymentMethod, PaymentStatus } from "../types/index.ts";

/*
  ⚠ ბაზას არ ეხება: ანალიტიკის ყველა ციფრი `Order[]`-დან ითვლება.
  ამ ფაილის ტესტები სწორედ იმ განმარტებებს იცავს, რომლებზეც ზურაბს
  ციფრები უნდა სჯეროდეს.
*/

const H = 60 * 60 * 1000;

/** თბილისის დღე + საათი → epoch ms */
function at(day: string, hour = 12): number {
  return (parseTbilisiDay(day) as number) + hour * H;
}

function windowOf(from: string, to: string): Window {
  const r = resolveDayRange(from, to, 366);
  assert.ok(r.ok);
  return { start: r.range.start, end: r.range.end };
}

let seq = 0;
function order(
  createdAt: number,
  opts: {
    status?: OrderStatus;
    method?: PaymentMethod;
    pay?: PaymentStatus;
    subtotal?: number;
    region?: Order["delivery"]["region"];
    items?: Array<{ id: string; title: string; qty: number; lineTotal: number }>;
  } = {},
): Order {
  const subtotal = opts.subtotal ?? 100;
  const items = opts.items ?? [{ id: "p1", title: "ტელევიზორი", qty: 1, lineTotal: subtotal }];
  seq += 1;
  return {
    id: `o${seq}`,
    orderNumber: `GM2609${String(seq).padStart(4, "0")}`,
    publicToken: "t",
    idempotencyKey: `k${seq}`,
    items: items.map((i) => ({
      productId: i.id,
      slug: i.id,
      sku: "",
      title: { ka: i.title, en: "", ru: "" },
      categoryId: "c",
      purchaseMode: "cart",
      unitPrice: i.lineTotal / i.qty,
      qty: i.qty,
      lineTotal: i.lineTotal,
      imageUrl: "",
    })),
    customer: { name: "x", phone: "995555000000", locale: "ka", termsVersion: "", termsAcceptedAt: 0 },
    delivery: { region: opts.region ?? "tbilisi", city: "", address: "" },
    payment: {
      method: opts.method ?? "installment",
      providerId: opts.method === "cash_on_delivery" ? null : "credo",
      status: opts.pay ?? "settled",
      externalOrderCode: null,
      providerStatus: null,
      providerAmount: null,
      redirectUrl: null,
      feeRate: 0.03,
      checkedAt: null,
      pollNextAt: null,
      attempts: [],
      events: [],
    } as OrderPayment,
    stock: { state: "committed", reservedUntil: null, changedAt: 0 },
    orderStatus: opts.status ?? "confirmed",
    subtotal,
    deliveryFee: 0,
    deliveryFeePending: false,
    total: subtotal,
    createdAt,
    updatedAt: createdAt,
  };
}

// ── რა არის გაყიდვა ──

test("განვადება გაყიდვაა, როცა ბანკმა ფული დაადასტურა", () => {
  assert.equal(isSale(order(0, { pay: "committed" })), true);
  assert.equal(isSale(order(0, { pay: "settled" })), true);
  for (const pay of ["pending", "approved", "action_required", "declined", "expired"] as const) {
    assert.equal(isSale(order(0, { pay })), false, pay);
  }
});

test("კურიერთან გადახდა გაყიდვაა მხოლოდ დასრულებისას — მანამდე ფული ხელში არ არის", () => {
  const cod = (status: OrderStatus) => order(0, { method: "cash_on_delivery", pay: "pending", status });
  assert.equal(isSale(cod("completed")), true);
  for (const status of ["new", "confirmed", "shipped"] as const) {
    assert.equal(isSale(cod(status)), false, status);
  }
});

test("გაუქმებული არასოდეს ითვლება — ფულიანი შეუსაბამობაც კი", () => {
  assert.equal(isSale(order(0, { status: "cancelled", pay: "settled" })), false);
  assert.equal(isSale(order(0, { status: "abandoned", pay: "committed" })), false);
});

// ── ჭრილები ──

test("დღე თბილისის დროით — 23:30 UTC უკვე მომდევნო დღეა", () => {
  const lateUtc = Date.UTC(2026, 8, 26, 21, 30); // 27 სექტემბერი, 01:30 თბილისით
  assert.equal(bucketKey(lateUtc, "day"), "2026-09-27");
});

test("კვირა ორშაბათით იწყება", () => {
  assert.equal(bucketKey(at("2026-09-27"), "week"), "2026-09-21", "კვირა → წინა ორშაბათი");
  assert.equal(bucketKey(at("2026-09-21"), "week"), "2026-09-21", "ორშაბათი თავისივე კვირაა");
  assert.equal(bucketKey(at("2026-10-01"), "week"), "2026-09-28");
});

test("თვე", () => {
  assert.equal(bucketKey(at("2026-09-30", 23), "month"), "2026-09");
  assert.equal(bucketKey(at("2026-10-01", 0), "month"), "2026-10");
});

test("ჭრილები უწყვეტია — ცარიელი დღეები ღერძიდან არ ვარდება", () => {
  const days = bucketsBetween(windowOf("2026-09-28", "2026-10-04"), "day");
  assert.deepEqual(days, [
    "2026-09-28",
    "2026-09-29",
    "2026-09-30",
    "2026-10-01",
    "2026-10-02",
    "2026-10-03",
    "2026-10-04",
  ]);
  assert.deepEqual(bucketsBetween(windowOf("2026-09-01", "2026-10-31"), "month"), ["2026-09", "2026-10"]);
  assert.deepEqual(bucketsBetween(windowOf("2026-09-25", "2026-10-06"), "week"), [
    "2026-09-21",
    "2026-09-28",
    "2026-10-05",
  ]);
});

test("წარწერები ქართულად", () => {
  assert.equal(bucketLabel("2026-09-27", "day"), "27 სექ");
  assert.equal(bucketLabel("2026-09-21", "week"), "21 სექ");
  assert.equal(bucketLabel("2026-10", "month"), "ოქტ 2026");
});

test("ჭრილი პერიოდის სიგრძეზეა დამოკიდებული", () => {
  assert.equal(pickGranularity(7), "day");
  assert.equal(pickGranularity(31), "day");
  assert.equal(pickGranularity(90), "week");
  assert.equal(pickGranularity(365), "month");
});

// ── ანგარიში ──

const SEPT = windowOf("2026-09-01", "2026-09-30");

test("მაჩვენებლები: თანხა, გაყიდვები, საშუალო, შემოსული, გაუქმებული", () => {
  const report = buildReport(
    [
      order(at("2026-09-05"), { subtotal: 899 }),
      order(at("2026-09-06"), { subtotal: 301 }),
      order(at("2026-09-07"), { pay: "pending" }),
      order(at("2026-09-08"), { status: "cancelled", pay: "declined" }),
      order(at("2026-09-09"), { status: "abandoned", pay: "expired" }),
    ],
    SEPT,
    "day",
  );

  assert.deepEqual(report.totals.current, {
    revenue: 1200,
    sales: 2,
    averageOrder: 600,
    incoming: 5,
    closed: 2,
    leads: 0,
    leadsDone: 0,
  });
});

test("მიწოდება თანხაში არ შედის — მხოლოდ საქონელი", () => {
  const o = order(at("2026-09-05"), { subtotal: 100 });
  o.deliveryFee = 15;
  o.total = 115;
  assert.equal(buildReport([o], SEPT, "day").totals.current.revenue, 100);
});

test("წინა პერიოდი იმავე სიგრძისაა და უშუალოდ წინ დგას", () => {
  const report = buildReport(
    [
      order(at("2026-08-02"), { subtotal: 500 }), // აგვისტო (წინა 30 დღე: 2–31 აგვისტო)
      order(at("2026-08-01"), { subtotal: 999 }), // წინა პერიოდის გარეთ
      order(at("2026-09-02"), { subtotal: 200 }),
    ],
    SEPT,
    "day",
  );
  assert.equal(report.totals.previous.revenue, 500);
  assert.equal(report.totals.current.revenue, 200);
});

test("საზღვარი: ბოლო დღის 23:59 შედის, მომდევნო 00:00 — არა", () => {
  const report = buildReport(
    [order(at("2026-09-30", 23) + 59 * 60 * 1000), order(at("2026-10-01", 0))],
    SEPT,
    "day",
  );
  assert.equal(report.totals.current.incoming, 1);
});

test("დინამიკა: ყოველ ჭრილს თავისი თანხა, წინა პერიოდი რიგითობით", () => {
  const week = windowOf("2026-09-28", "2026-10-04");
  const report = buildReport(
    [
      order(at("2026-09-28"), { subtotal: 100 }),
      order(at("2026-09-28"), { subtotal: 50 }),
      order(at("2026-10-02"), { subtotal: 300 }),
      order(at("2026-09-21"), { subtotal: 70 }), // წინა კვირის ორშაბათი
    ],
    week,
    "day",
  );

  assert.equal(report.series.length, 7);
  assert.deepEqual(report.series[0], {
    key: "2026-09-28",
    label: "28 სექ",
    revenue: 150,
    sales: 2,
    previousRevenue: 70,
  });
  assert.equal(report.series[4].revenue, 300);
  assert.equal(report.series[1].revenue, 0, "ცარიელი დღე ნულია და არა გამოტოვებული");
});

test("ტოპ პროდუქტები: თანხით, წილით, მხოლოდ გაყიდვებიდან", () => {
  const report = buildReport(
    [
      order(at("2026-09-05"), { items: [{ id: "tv", title: "ტელევიზორი", qty: 1, lineTotal: 800 }], subtotal: 800 }),
      order(at("2026-09-06"), {
        items: [
          { id: "kettle", title: "ჩაიდანი", qty: 3, lineTotal: 120 },
          { id: "tv", title: "ტელევიზორი", qty: 1, lineTotal: 800 },
        ],
        subtotal: 920,
      }),
      order(at("2026-09-07"), {
        status: "cancelled",
        pay: "declined",
        items: [{ id: "fridge", title: "მაცივარი", qty: 1, lineTotal: 5000 }],
        subtotal: 5000,
      }),
    ],
    SEPT,
    "day",
  );

  assert.deepEqual(
    report.topProducts.map((p) => [p.productId, p.qty, p.revenue, p.sales]),
    [
      ["tv", 2, 1600, 2],
      ["kettle", 3, 120, 1],
    ],
    "გაუქმებული მაცივარი რეიტინგში არ ხვდება",
  );
  assert.ok(Math.abs(report.topProducts[0].share - 1600 / 1720) < 1e-9);
});

test(`რეიტინგი მაქსიმუმ ${TOP_PRODUCTS} პროდუქტია`, () => {
  const orders = Array.from({ length: TOP_PRODUCTS + 5 }, (_, i) =>
    order(at("2026-09-05"), { items: [{ id: `p${i}`, title: `პროდუქტი ${i}`, qty: 1, lineTotal: 10 + i }], subtotal: 10 + i }),
  );
  assert.equal(buildReport(orders, SEPT, "day").topProducts.length, TOP_PRODUCTS);
});

test("რეგიონები და გადახდის მეთოდები — წილით, თანხის კლებით", () => {
  const report = buildReport(
    [
      order(at("2026-09-05"), { region: "imereti", subtotal: 300 }),
      order(at("2026-09-06"), { region: "tbilisi", subtotal: 600 }),
      order(at("2026-09-07"), { region: "", subtotal: 100, method: "cash_on_delivery", status: "completed", pay: "pending" }),
    ],
    SEPT,
    "day",
  );

  assert.deepEqual(
    report.regions.map((r) => [r.label, r.revenue, r.sales, r.share]),
    [
      ["თბილისი", 600, 1, 0.6],
      ["იმერეთი", 300, 1, 0.3],
      ["მითითებული არ არის", 100, 1, 0.1],
    ],
  );
  assert.deepEqual(
    report.methods.map((m) => [m.label, m.revenue]),
    [
      ["განვადება", 900],
      ["გადახდა კურიერთან", 100],
    ],
  );
});

test("ცარიელი პერიოდი: ნულები და უწყვეტი ღერძი, არა შეცდომა", () => {
  const report = buildReport([], SEPT, "week");
  assert.equal(report.totals.current.revenue, 0);
  assert.equal(report.totals.current.averageOrder, 0);
  assert.ok(report.series.length >= 5);
  assert.deepEqual(report.topProducts, []);
});

test("ცვლილება პროცენტებში", () => {
  assert.equal(percentChange(150, 100), 50);
  assert.equal(percentChange(50, 100), -50);
  assert.equal(percentChange(100, 300), -66.7);
  assert.equal(percentChange(5, 0), null, "ნულიდან ზრდა პროცენტით არ გამოიხატება");
  assert.equal(percentChange(0, 0), null);
});

// ── შეკვეთის ბედი ──

test("შეკვეთის ბედი: ხუთი კატეგორია, თითო შეკვეთა ზუსტად ერთში", () => {
  assert.equal(orderOutcome(order(0, { pay: "settled" })), "sold");
  assert.equal(orderOutcome(order(0, { pay: "pending", status: "new" })), "open");
  assert.equal(
    orderOutcome(order(0, { method: "cash_on_delivery", pay: "pending", status: "shipped" })),
    "open",
    "გზაშია, ფული ჯერ ხელში არ არის",
  );
  assert.equal(
    orderOutcome(order(0, { status: "cancelled", pay: "declined" })),
    "declined",
    "პოლინგი უარყოფილს აუქმებს — მიზეზი მაინც ბანკია",
  );
  assert.equal(orderOutcome(order(0, { status: "abandoned", pay: "expired" })), "abandoned");
  assert.equal(
    orderOutcome(order(0, { status: "cancelled", method: "cash_on_delivery", pay: "pending" })),
    "cancelled",
  );
  assert.equal(
    orderOutcome(order(0, { status: "cancelled", pay: "settled" })),
    "cancelled",
    "ფულიანი შეუსაბამობა გაყიდვა არ არის",
  );
});

test("შეკვეთის ბედი ანგარიშში: ხუთივე, ფიქსირებული რიგით, ნულოვანიც", () => {
  const report = buildReport(
    [
      order(at("2026-09-05")),
      order(at("2026-09-06")),
      order(at("2026-09-07"), { status: "cancelled", pay: "declined" }),
      order(at("2026-09-08"), { status: "new", pay: "pending" }),
    ],
    SEPT,
    "day",
  );
  assert.deepEqual(
    report.outcomes.map((o) => [o.key, o.count, o.share]),
    [
      ["sold", 2, 0.5],
      ["open", 1, 0.25],
      ["cancelled", 0, 0],
      ["declined", 1, 0.25],
      ["abandoned", 0, 0],
    ],
  );
});

// ── მოთხოვნები ──

function lead(createdAt: number, productId: string, productTitle: string, status: LeadInput["status"] = "new"): LeadInput {
  return { createdAt, productId, productTitle, status };
}

test("მოთხოვნები: ჯამი, დამუშავებული, შედარების პერიოდი", () => {
  const report = buildReport([], SEPT, "day", {
    leads: [
      lead(at("2026-09-05"), "pool", "აუზი", "done"),
      lead(at("2026-09-06"), "pool", "აუზი"),
      lead(at("2026-09-07"), "boiler", "ქვაბი"),
      lead(at("2026-08-15"), "pool", "აუზი"),
    ],
  });
  assert.equal(report.totals.current.leads, 3);
  assert.equal(report.totals.current.leadsDone, 1);
  assert.equal(report.totals.previous.leads, 1);
});

test("მოთხოვნადი პროდუქტები: რაოდენობით, პროდუქტის მიხედვით, უსათაურო ცალკე", () => {
  const report = buildReport([], SEPT, "day", {
    leads: [
      lead(at("2026-09-05"), "pool", "აუზი 4×2"),
      lead(at("2026-09-06"), "pool", "აუზი 4×2 მ"),
      lead(at("2026-09-07"), "boiler", "ქვაბი"),
      lead(at("2026-09-08"), "", ""),
    ],
  });
  assert.deepEqual(
    report.topRequested.map((r) => [r.productId, r.title, r.count, r.share]),
    [
      ["pool", "აუზი 4×2 მ", 2, 0.5],
      ["", "პროდუქტი მითითებული არ არის", 1, 0.25],
      ["boiler", "ქვაბი", 1, 0.25],
    ],
    "ერთი პროდუქტი ერთ სტრიქონად, ბოლო სათაურით",
  );
});

test("მოთხოვნები დროში: ჭრილებად, შედარების პერიოდით", () => {
  const week = windowOf("2026-09-28", "2026-10-04");
  const report = buildReport([], week, "day", {
    leads: [
      lead(at("2026-09-28"), "a", "a"),
      lead(at("2026-09-28"), "b", "b"),
      lead(at("2026-09-21"), "c", "c"),
    ],
  });
  assert.equal(report.leadSeries.length, 7);
  assert.deepEqual(report.leadSeries[0], { key: "2026-09-28", label: "28 სექ", count: 2, previousCount: 1 });
  assert.equal(report.leadSeries[1].count, 0);
});

// ── შედარების პერიოდი ──

test("წლით გადაწევა: 29 თებერვალი 28-ზე ჩამოდის", () => {
  assert.equal(shiftDayKeyByYears("2026-10-02", -1), "2025-10-02");
  assert.equal(shiftDayKeyByYears("2028-02-29", -1), "2027-02-28");
  assert.equal(shiftDayKeyByYears("2027-02-28", 1), "2028-02-28");
});

test("შედარება წინა პერიოდთან: იმავე სიგრძის, უშუალოდ წინ", () => {
  const r = resolveDayRange("2026-09-01", "2026-09-30", 366);
  assert.ok(r.ok);
  const c = compareWindowFor(r.range, "previous");
  assert.equal(c.from, "2026-08-02");
  assert.equal(c.to, "2026-08-31");
  assert.equal(c.end, r.range.start);
  assert.equal(c.end - c.start, r.range.end - r.range.start);
});

test("შედარება შარშანდელთან: იგივე თარიღები, წინა წელს", () => {
  const r = resolveDayRange("2026-01-01", "2026-10-02", 366);
  assert.ok(r.ok);
  const c = compareWindowFor(r.range, "year");
  assert.equal(c.from, "2025-01-01");
  assert.equal(c.to, "2025-10-02");
  assert.equal(c.start, parseTbilisiDay("2025-01-01"));
  assert.equal(c.end, (parseTbilisiDay("2025-10-02") as number) + 24 * H);

  const feb = resolveDayRange("2028-02-01", "2028-02-29", 366);
  assert.ok(feb.ok);
  assert.equal(compareWindowFor(feb.range, "year").to, "2027-02-28", "ნაკიანი დღე");
});

test("ანგარიში შარშანდელთან შედარებით", () => {
  const r = resolveDayRange("2026-09-01", "2026-09-30", 366);
  assert.ok(r.ok);
  const compare = compareWindowFor(r.range, "year");
  const report = buildReport(
    [
      order(at("2026-09-10"), { subtotal: 300 }),
      order(at("2025-09-10"), { subtotal: 100 }), // შარშან
      order(at("2026-08-10"), { subtotal: 999 }), // წინა თვე — ამ რეჟიმში არ ითვლება
    ],
    { start: r.range.start, end: r.range.end },
    "day",
    { compare },
  );
  assert.equal(report.totals.current.revenue, 300);
  assert.equal(report.totals.previous.revenue, 100);
  assert.equal(report.series[9].previousRevenue, 100, "10 სექტემბერი ↔ შარშან 10 სექტემბერი");
});
