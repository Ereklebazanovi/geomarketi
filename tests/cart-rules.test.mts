import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildValidation,
  categoryAllowsCart,
  collectCategoryIds,
  evaluateLine,
  isCartUnchanged,
  parseCartInput,
  reconcileCart,
  type DocRecord,
} from "../lib/cart-rules.ts";

/*
  ⚠ Firestore აქ არ მონაწილეობს: წესები ნედლ ობიექტებზე მუშაობს, ანუ
  ცოცხალი ბაზის კვოტა არ იხარჯება. სწორედ ამისთვის გაიტანა ლოგიკა
  `lib/cart-rules.ts`-ში route-ებიდან.
*/

const CART = new Set(["teknika"]);

function product(data: Record<string, unknown> | null, id = "p1"): DocRecord {
  return { id, data };
}

const GOOD = {
  slug: "p1",
  title: { ka: "ნივთი", en: "Item", ru: "Товар" },
  categoryId: "teknika",
  price: 60,
  images: ["https://example.com/a.jpg"],
};

// ── parseCartInput ──

test("parseCartInput უგულებელყოფს ნაგავს", () => {
  assert.deepEqual(parseCartInput(null), { lines: [], invalid: [] });
  assert.deepEqual(parseCartInput("not an array"), { lines: [], invalid: [] });
  assert.deepEqual(parseCartInput([null, 42, {}, { qty: 3 }]), { lines: [], invalid: [] });
});

test("parseCartInput ჭრის რაოდენობას ზღვრებში", () => {
  const { lines } = parseCartInput([
    { productId: "a", qty: 99999 },
    { productId: "b", qty: 0 },
    { productId: "c", qty: -5 },
    { productId: "d", qty: 2.9 },
    { productId: "e" },
  ]);
  assert.deepEqual(
    lines.map((l) => l.qty),
    [99, 1, 1, 2, 1],
  );
});

test("parseCartInput შლის დუბლიკატებს", () => {
  const { lines } = parseCartInput([
    { productId: "a", qty: 2 },
    { productId: "a", qty: 7 },
  ]);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].qty, 2, "პირველი ჩანაწერი რჩება");
});

test("parseCartInput დაცულ სახელს ბაზამდე არ უშვებს", () => {
  /*
    Firestore `__proto__`-ზე ქსელამდე აგდებს შეცდომას და route 500-ს
    დააბრუნებდა. ასეთი იდენტიფიკატორი `invalid`-ში მიდის და პასუხში
    `not_found`-ად ბრუნდება, რომ კალათიდან გაქრეს.
  */
  const { lines, invalid } = parseCartInput([
    { productId: "__proto__", qty: 1 },
    { productId: "a/b", qty: 1 },
    { productId: "ok", qty: 1 },
  ]);
  assert.deepEqual(invalid, ["__proto__", "a/b"]);
  assert.deepEqual(
    lines.map((l) => l.productId),
    ["ok"],
  );
});

test("parseCartInput ზღუდავს ხაზების რაოდენობას", () => {
  const many = Array.from({ length: 80 }, (_, i) => ({ productId: `p${i}`, qty: 1 }));
  assert.equal(parseCartInput(many).lines.length, 50);
});

test("parseCartInput უგრძეს იდენტიფიკატორს აგდებს", () => {
  const { lines, invalid } = parseCartInput([{ productId: "x".repeat(201), qty: 1 }]);
  assert.equal(lines.length, 0);
  assert.equal(invalid.length, 0, "ექოში ჩასმაც არ ღირს");
});

test("parseCartInput ინახავს expectedUnitPrice-ს მხოლოდ რიცხვად", () => {
  const { lines } = parseCartInput([
    { productId: "a", qty: 1, expectedUnitPrice: 60 },
    { productId: "b", qty: 1, expectedUnitPrice: "60" },
  ]);
  assert.equal(lines[0].expectedUnitPrice, 60);
  assert.equal(lines[1].expectedUnitPrice, undefined);
});

// ── categoryAllowsCart: fail-closed ──

test("categoryAllowsCart არარსებულ კატეგორიას არ უშვებს", () => {
  /*
    ეს არის ის ხვრელი, რომელიც პირველ ვერსიაში იყო: პროდუქტი, რომლის
    categoryId წაშლილ კატეგორიაზე მიუთითებს, კალათაში გაივლიდა.
  */
  assert.equal(categoryAllowsCart(null), false);
  assert.equal(categoryAllowsCart(undefined), false);
});

test("categoryAllowsCart დამალულ კატეგორიას არ უშვებს", () => {
  assert.equal(categoryAllowsCart({ isActive: false }), false);
});

test("categoryAllowsCart quote რეჟიმს არ უშვებს", () => {
  assert.equal(categoryAllowsCart({ purchaseMode: "quote" }), false);
});

test("categoryAllowsCart არსებულ cart-კატეგორიას უშვებს", () => {
  assert.equal(categoryAllowsCart({}), true);
  assert.equal(categoryAllowsCart({ purchaseMode: "cart", isActive: true }), true);
});

test("collectCategoryIds აბრუნებს უნიკალურ და ვალიდურ იდენტიფიკატორებს", () => {
  const ids = collectCategoryIds([
    product({ categoryId: "a" }, "p1"),
    product({ categoryId: "a" }, "p2"),
    product({ categoryId: "__x__" }, "p3"),
    product({ categoryId: 42 }, "p4"),
    product(null, "p5"),
  ]);
  assert.deepEqual(ids, ["a"]);
});

// ── evaluateLine ──

test("evaluateLine: არარსებული პროდუქტი", () => {
  const v = evaluateLine({ productId: "p1", qty: 1 }, product(null), CART);
  assert.deepEqual(v, { ok: false, issue: "not_found" });
});

test("evaluateLine: დამალული პროდუქტი", () => {
  const v = evaluateLine({ productId: "p1", qty: 1 }, product({ ...GOOD, isActive: false }), CART);
  assert.deepEqual(v, { ok: false, issue: "inactive" });
});

test("evaluateLine: quote კატეგორია, ფასის გარეშე ნივთი და შეთანხმებითი ფასი", () => {
  const cases: Record<string, unknown>[] = [
    { ...GOOD, categoryId: "sxva" },
    { ...GOOD, price: null },
    { ...GOOD, isNegotiable: true },
  ];
  for (const data of cases) {
    const v = evaluateLine({ productId: "p1", qty: 1 }, product(data), CART);
    assert.deepEqual(v, { ok: false, issue: "quote_only" });
  }
});

test("evaluateLine: მარაგი ამოწურულია", () => {
  for (const data of [{ ...GOOD, inStock: false }, { ...GOOD, stockQty: 0 }]) {
    const v = evaluateLine({ productId: "p1", qty: 1 }, product(data), CART);
    assert.deepEqual(v, { ok: false, issue: "out_of_stock" });
  }
});

test("evaluateLine: რაოდენობა მარაგამდე მცირდება", () => {
  const v = evaluateLine({ productId: "p1", qty: 5 }, product({ ...GOOD, stockQty: 2 }), CART);
  assert.ok(v.ok);
  assert.equal(v.line.qty, 2);
  assert.equal(v.line.maxQty, 2);
  assert.deepEqual(v.line.issues, ["qty_reduced"]);
  assert.equal(v.line.lineTotal, 120);
});

test("evaluateLine: ფასის ცვლილება ფიქსირდება", () => {
  const v = evaluateLine(
    { productId: "p1", qty: 1, expectedUnitPrice: 55 },
    product(GOOD),
    CART,
  );
  assert.ok(v.ok);
  assert.deepEqual(v.line.issues, ["price_changed"]);
  assert.equal(v.line.unitPrice, 60, "ნამდვილი ფასი ბრუნდება და არა ნანახი");
});

test("evaluateLine: იგივე ფასი ცვლილებად არ ითვლება", () => {
  const v = evaluateLine(
    { productId: "p1", qty: 1, expectedUnitPrice: 60 },
    product(GOOD),
    CART,
  );
  assert.ok(v.ok);
  assert.deepEqual(v.line.issues, []);
});

test("evaluateLine: მარაგის გარეშე პროდუქტს ზღვარი არ აქვს", () => {
  const v = evaluateLine({ productId: "p1", qty: 7 }, product(GOOD), CART);
  assert.ok(v.ok);
  assert.equal(v.line.maxQty, null);
  assert.equal(v.line.qty, 7);
});

test("evaluateLine: ჯამი მრგვალდება", () => {
  // 19.99 * 7 ორობითში 139.92999999999998-ია
  const v = evaluateLine({ productId: "p1", qty: 7 }, product({ ...GOOD, price: 19.99 }), CART);
  assert.ok(v.ok);
  assert.equal(v.line.lineTotal, 139.93);
});

// ── buildValidation ──

test("buildValidation კრებს ჯამს და ამოვარდნილებს", () => {
  const input = [
    { productId: "p1", qty: 2 },
    { productId: "p2", qty: 1 },
    { productId: "p3", qty: 1 },
  ];
  const products = [
    product({ ...GOOD, price: 19.99 }, "p1"),
    product(null, "p2"),
    product({ ...GOOD, categoryId: "sxva" }, "p3"),
  ];

  const result = buildValidation(input, products, CART, ["__proto__"]);

  assert.equal(result.lines.length, 1);
  assert.equal(result.subtotal, 39.98);
  assert.deepEqual(result.removed, [
    { productId: "__proto__", issue: "not_found" },
    { productId: "p2", issue: "not_found" },
    { productId: "p3", issue: "quote_only" },
  ]);
});

test("buildValidation: ჯამი არ ცურავს ბევრ ხაზზე", () => {
  /*
    თითო ხაზი ზუსტია (59.97), მაგრამ ათჯერ დაგროვება 599.7000000000002-ს
    იძლევა. სწორედ ამიტომ მრგვალდება `subtotal`-იც და არა მხოლოდ ხაზი.
  */
  const input = Array.from({ length: 10 }, (_, i) => ({ productId: `p${i}`, qty: 3 }));
  const products = input.map((l) => product({ ...GOOD, price: 19.99 }, l.productId));
  const result = buildValidation(input, products, CART);
  assert.equal(result.subtotal, 599.7);
});

test("isCartUnchanged იცავს შეკვეთის შექმნას", () => {
  const clean = buildValidation([{ productId: "p1", qty: 1 }], [product(GOOD)], CART);
  assert.equal(isCartUnchanged(clean), true);

  const reduced = buildValidation(
    [{ productId: "p1", qty: 5 }],
    [product({ ...GOOD, stockQty: 2 })],
    CART,
  );
  assert.equal(isCartUnchanged(reduced), false, "შემცირებული რაოდენობა დადასტურებას ითხოვს");

  const dropped = buildValidation([{ productId: "p1", qty: 1 }], [product(null)], CART);
  assert.equal(isCartUnchanged(dropped), false);
});

// ── reconcileCart ──

test("reconcileCart: ამოგდებული ხაზი ქრება ბრაუზერის კალათიდან", () => {
  /*
    სწორედ ეს იყო ცოცხალი ბაგი (2026-09-21): ხატულაზე „1" ეწერა, პანელში
    კი არაფერი — რადგან ამოგდებული ხაზი მხოლოდ სერვერის პასუხიდან
    ქრებოდა და არა localStorage-იდან.
  */
  const lines = [
    { productId: "p1", qty: 1 },
    { productId: "ghost", qty: 1 },
  ];
  const result = buildValidation(
    [
      { productId: "p1", qty: 1 },
      { productId: "ghost", qty: 1 },
    ],
    [product(GOOD), product(null, "ghost")],
    CART,
  );

  assert.deepEqual(reconcileCart(lines, result), [{ productId: "p1", qty: 1 }]);
});

test("reconcileCart: შემცირებული რაოდენობა სწორდება", () => {
  const lines = [{ productId: "p1", qty: 5 }];
  const result = buildValidation(
    [{ productId: "p1", qty: 5 }],
    [product({ ...GOOD, stockQty: 2 })],
    CART,
  );

  assert.deepEqual(reconcileCart(lines, result), [{ productId: "p1", qty: 2 }]);
});

test("reconcileCart: სუფთა კალათაზე `null` — ჩაწერა არ სჭირდება", () => {
  /*
    ⚠ ეს მარყუჟის დაცვაა და არა ოპტიმიზაცია: ყოველი ჩაწერა ვალიდაციის
    ახალ რაუნდს იწვევს, ანუ უპირობო პასუხი აღარასოდეს გაჩერდებოდა.
  */
  const lines = [{ productId: "p1", qty: 1 }];
  const result = buildValidation([{ productId: "p1", qty: 1 }], [product(GOOD)], CART);

  assert.equal(reconcileCart(lines, result), null);
});

test("reconcileCart: ყველა ხაზის ამოვარდნა ცარიელ კალათას იძლევა", () => {
  const lines = [{ productId: "p1", qty: 2 }];
  const result = buildValidation([{ productId: "p1", qty: 2 }], [product(null)], CART);

  assert.deepEqual(reconcileCart(lines, result), []);
});

// ── hasBulky ──

test("hasBulky: მსხვილგაბარიტიანი კატეგორიის ნივთი ნიშანს რთავს", () => {
  const result = buildValidation(
    [{ productId: "p1", qty: 1 }],
    [product(GOOD)],
    CART,
    [],
    new Set(["teknika"]),
  );

  assert.equal(result.hasBulky, true);
});

test("hasBulky: ნაგულისხმევად გამორთულია", () => {
  const result = buildValidation([{ productId: "p1", qty: 1 }], [product(GOOD)], CART);
  assert.equal(result.hasBulky, false, "სია არ გადმოგვეცა — ვარაუდით არ ვრთავთ");
});

test("hasBulky: ამოვარდნილი ხაზი ნიშანს არ რთავს", () => {
  /*
    ⚠ წაშლილი მაცივარი შეკვეთაში არ მიდის, ანუ მიწოდებასაც არ
    განსაზღვრავს — თორემ ერთხელ ამოვარდნილი ნივთი მთელ კალათას
    სამუდამოდ „დასაზუსტებელზე" დატოვებდა.
  */
  const result = buildValidation(
    [
      { productId: "p1", qty: 1 },
      { productId: "gone", qty: 1 },
    ],
    [product({ ...GOOD, categoryId: "avejis" }, "p1"), product(null, "gone")],
    new Set(["avejis"]),
    [],
    new Set(["teknika"]),
  );

  assert.equal(result.hasBulky, false);
  assert.equal(result.removed.length, 1);
});

test("hasBulky: ერთი მსხვილგაბარიტიანი ნივთიც საკმარისია", () => {
  const result = buildValidation(
    [
      { productId: "p1", qty: 1 },
      { productId: "p2", qty: 1 },
    ],
    [
      product({ ...GOOD, categoryId: "teknika" }, "p1"),
      product({ ...GOOD, categoryId: "aveji" }, "p2"),
    ],
    new Set(["teknika", "aveji"]),
    [],
    new Set(["aveji"]),
  );

  assert.equal(result.hasBulky, true);
  assert.equal(result.lines.length, 2);
});
