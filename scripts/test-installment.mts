/**
 * ცოცხალი სატესტო განვადება — ფაზა 3-ის დასახურად.
 *
 * გაშვება:
 *   npm run test:installment                    — მშრალი, ბანკს არაფერი ეგზავნება
 *   npm run test:installment -- --send          — ქმნის განაცხადს ბანკში
 *   npm run test:installment -- --status GMTEST…  — სტატუსის შემოწმება
 *   npm run test:installment -- --send --unit 50 --qty 2
 *
 * ⚠ **იყენებს პროდაქშენის კოდს და არა საკუთარ ასლს**: `credoProvider`,
 * `toCredoProducts`, `orderCheck`, `client` — ზუსტად ის გზა, რომლითაც
 * ნამდვილი შეკვეთა გადის. ასე ტესტი იმას ამოწმებს, რაც რეალურად მუშაობს.
 *
 * ⚠ Firestore-ს **არ ეხება**: შეკვეთა სინთეზურია, მეხსიერებაში. არც
 * პროდაქშენის ბაზა იცვლება, არც კვოტა იხარჯება.
 *
 * ⚠ ეს სკრიპტი ბანკში **ნამდვილ განაცხადს** ქმნის, როცა `--send` მიეცემა.
 * ბმულის შევსება ნამდვილ საკრედიტო მოთხოვნას ნიშნავს კონკრეტული
 * ადამიანისთვის. თინათინ კაპანაძესთან შეთანხმებულია (2026-09-17):
 * განაცხადი ბოლომდე მიგვყავს, ვწერთ მას, ის ამოწმებს ჯამს და აუქმებს.
 */

import { credoProvider } from "../lib/payments/credo/index.ts";
import { toCredoProducts, payloadTotalTetri } from "../lib/payments/credo/payload.ts";
import { PaymentProviderError } from "../lib/payments/errors.ts";
import type { Order, OrderItem } from "../types/index.ts";

/*
  ⚠ რატომ 2 × 100 ₾ და არა 2 × 50 ₾.

  ბანკის დადასტურებული მინიმუმი **100 ₾**-ია. ტესტის მთელი აზრი იმის
  გარკვევაა, `price` ერთეულის ფასია თუ ხაზის ჯამი:

    2 × 50 ₾  → per-unit: 100 ₾ ✓   line-total:  50 ₾ ✗ მინიმუმზე დაბლა
    2 × 100 ₾ → per-unit: 200 ₾ ✓   line-total: 100 ₾ ✓ ზუსტად მინიმუმზე

  პირველ ვარიანტში, თუ ინტერპრეტაცია „ხაზის ჯამია", განაცხადი ლიმიტის
  გამო შეიძლება საერთოდ არ გაიაროს — და ჩვენ ვერ გავიგებთ, ლიმიტმა
  დაბლოკა თუ სხვა რამ. მეორე ვარიანტში ორივე ინტერპრეტაცია ვალიდურ
  თანხას იძლევა და პასუხი ცალსახაა: თინათინი ნახავს ან 200-ს, ან 100-ს.
*/
const DEFAULT_UNIT_PRICE = 100;
const DEFAULT_QTY = 2;

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function num(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** სინთეზური შეკვეთა — მხოლოდ ის ველები, რომლებსაც პროვაიდერი კითხულობს. */
function buildOrder(orderNumber: string, unitPrice: number, qty: number): Order {
  const item: OrderItem = {
    productId: "GMTESTITEM",
    slug: "gmtestitem",
    sku: "GMTEST",
    title: { ka: "სატესტო ნივთი ქართულად", en: "Test item", ru: "Тестовый товар" },
    categoryId: "teknika",
    purchaseMode: "cart",
    unitPrice,
    qty,
    lineTotal: unitPrice * qty,
    imageUrl: "",
  };

  const now = Date.now();

  return {
    id: "test",
    orderNumber,
    publicToken: "0".repeat(32),
    idempotencyKey: orderNumber,
    items: [item],
    customer: {
      name: "სატესტო შეკვეთა",
      phone: "555000000",
      locale: "ka",
      termsVersion: "test",
      termsAcceptedAt: now,
    },
    delivery: { region: "tbilisi", city: "თბილისი", address: "სატესტო" },
    payment: {
      method: "installment",
      providerId: "credo",
      status: "pending",
      externalOrderCode: null,
      providerStatus: null,
      providerAmount: null,
      redirectUrl: null,
      feeRate: 0.03,
      checkedAt: null,
      pollNextAt: null,
      attempts: [],
      events: [],
    },
    stock: { state: "reserved", reservedUntil: now + 86_400_000, changedAt: now },
    orderStatus: "new",
    subtotal: item.lineTotal,
    deliveryFee: 0,
    deliveryFeePending: true,
    total: item.lineTotal,
    createdAt: now,
    updatedAt: now,
  };
}

async function checkStatus(code: string) {
  const order = buildOrder("GMTEST", 100, 2);
  order.payment.externalOrderCode = code;

  console.log(`\nსტატუსის შემოწმება: ${code}`);

  try {
    const result = await credoProvider.fetchStatus(order);
    console.log(`  ნორმალიზებული:  ${result.status}`);
    console.log(`  ბანკის კოდი:    ${result.providerStatus ?? "— (no data)"}`);
    console.log(`  ბანკის თანხა:   ${result.providerAmount ?? "—"} ₾`);
    console.log(`  ნედლი პასუხი:   ${result.raw}`);

    if (result.providerStatus === null) {
      console.log("\n  ℹ `no data` ნიშნავს, რომ განაცხადი ჯერ არ შევსებულა.");
      console.log("    დოკუმენტაცია ინიციაციიდან 30 წუთს ითხოვს.");
    }
    if (result.status === "committed") {
      console.log("\n  ⭐ ხელშეკრულება ხელმოწერილია — ავტოდელივერით თანხა ჩაირიცხება.");
    }
  } catch (err) {
    const raw = err instanceof PaymentProviderError ? err.raw : "";
    console.error(`  ✗ ${err instanceof Error ? err.message : String(err)}`);
    if (raw) console.error(`  ნედლი: ${raw}`);
  }
  console.log("");
}

async function main() {
  const statusCode = arg("status");
  if (statusCode) {
    await checkStatus(statusCode);
    return;
  }

  const send = process.argv.includes("--send");
  const unitPrice = num(arg("unit"), DEFAULT_UNIT_PRICE);
  const qty = Math.trunc(num(arg("qty"), DEFAULT_QTY));

  const orderNumber = `GMTEST${Date.now()}`;
  const order = buildOrder(orderNumber, unitPrice, qty);
  const products = toCredoProducts(order.items);

  const perUnitTotal = payloadTotalTetri(products, "per-unit") / 100;
  const lineTotalTotal = payloadTotalTetri(products, "line-total") / 100;

  console.log("\n── სატესტო განვადება ──");
  console.log(`  orderCode:    ${orderNumber}`);
  console.log(`  ნივთი:        ${unitPrice} ₾ × ${qty}`);
  console.log(`  ჩვენი ჯამი:   ${order.subtotal} ₾`);
  console.log(`  payload:      amount=${products[0].amount}, price=${products[0].price} თეთრი`);

  console.log("\n  ბანკის მხარეს ჯამი იქნება:");
  console.log(`    ${perUnitTotal} ₾  — თუ price ერთეულის ფასია (ჩვენი დაშვება)`);
  console.log(`    ${lineTotalTotal} ₾  — თუ price ხაზის სრული ღირებულებაა`);

  if (perUnitTotal < 100 || lineTotalTotal < 100) {
    console.log("\n  ⚠ ერთ-ერთი ვარიანტი ბანკის მინიმუმზე (100 ₾) დაბლაა.");
    console.log("    ასეთი ტესტი შეიძლება ლიმიტის გამო ჩავარდეს და პასუხი ბუნდოვანი დარჩეს.");
  }

  if (!send) {
    console.log("\n⏸  მშრალი გაშვება — ბანკს არაფერი გაეგზავნა.");
    console.log("   ნამდვილი განაცხადისთვის:  npm run test:installment -- --send\n");
    return;
  }

  console.log("\n  იგზავნება კრედოში…");

  try {
    const result = await credoProvider.createPayment({
      order,
      externalOrderCode: orderNumber,
      amount: order.subtotal,
    });

    console.log(`\n  ✓ განაცხადი შეიქმნა.`);
    console.log(`  ბმული: ${result.redirectUrl}`);
    console.log(`  ნედლი პასუხი: ${result.raw}`);

    console.log("\n── შემდეგი ნაბიჯები ──");
    console.log("  1. გახსენი ბმული და შეავსე განაცხადი ბოლომდე (ნამდვილი მონაცემებით).");
    console.log("  2. 30 წუთის შემდეგ შეამოწმე სტატუსი:");
    console.log(`       npm run test:installment -- --status ${orderNumber}`);
    console.log("  3. მიწერე თინათინს ქვემოთ მოცემული ინფორმაცია.");

    console.log("\n── თინათინისთვის გასაგზავნი ──");
    console.log(`  orderCode: ${orderNumber}`);
    console.log(`  ბმული: ${result.redirectUrl}`);
    console.log(`  გაგზავნილი payload: amount=${products[0].amount}, price=${products[0].price} თეთრი`);
    console.log(`  კითხვა: განაცხადი ${perUnitTotal} ₾-ად დარეგისტრირდა თუ ${lineTotalTotal} ₾-ად?`);
    console.log("");
  } catch (err) {
    const raw = err instanceof PaymentProviderError ? err.raw : "";
    console.error(`\n  ✗ ${err instanceof Error ? err.message : String(err)}`);
    if (raw) console.error(`  ნედლი პასუხი: ${raw}`);
    console.error("");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("\n❌ ვერ შესრულდა:", err);
  process.exit(1);
});
