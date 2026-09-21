import { FieldValue, type Firestore } from "firebase-admin/firestore";
import {
  buildValidation,
  categoryAllowsCart,
  categoryIsBulky,
  collectCategoryIds,
  isCartUnchanged,
  type DocRecord,
} from "./cart-rules.ts";
import { quoteDelivery } from "./delivery.ts";
import { formatOrderNumber, newPublicToken } from "./orders.ts";
import type {
  CartValidation,
  CartValidationInput,
  Order,
  OrderCustomer,
  OrderDelivery,
  PaymentMethod,
} from "../types/index.ts";

/**
 * შეკვეთის შექმნა — ერთი Firestore ტრანზაქცია.
 *
 * ⚠ რატომ არის ეს ცალკე ფაილი და არა route-ის შიგნით: ტრანზაქციული ქცევა
 * (გასაღების კონფლიქტი, მარაგის ჩამოჭრა, მრიცხველის ინკრემენტი,
 * პარალელური მოთხოვნები) მხოლოდ ნამდვილ Firestore-თან მოწმდება. `db`
 * პარამეტრია, ამიტომ ტესტი მას ემულატორს გადასცემს და ცოცხალ ბაზას
 * საერთოდ არ ეხება.
 *
 * ⚠ `server-only` აქ განზრახ არ არის იმპორტირებული: ის Node-ში პირდაპირი
 * გაშვებისას შეცდომას აგდებს და ემულატორის ტესტი ვერ ჩაიტვირთებოდა.
 * ფაილი საიდუმლოს არ კითხულობს — `db` გარედან მოდის.
 *
 * ⚠ იმპორტები შედარებითი გზითაა, რადგან Node `@/` მინიშნებას ვერ ხსნის.
 */

const HOUR_MS = 3_600_000;

export type CreateOrderParams = {
  idempotencyKey: string;
  lines: CartValidationInput[];
  customer: OrderCustomer;
  delivery: OrderDelivery;
  method: PaymentMethod;
  /** `settings/payments.stockReservationHours` */
  reservationHours: number;
  /** ტესტისთვის ფიქსირებული დრო; ჩვეულებრივ `Date.now()` */
  now?: number;
};

export type CreateOrderOutcome =
  | { kind: "created"; orderId: string; orderNumber: string; publicToken: string }
  | { kind: "duplicate"; orderId: string; orderNumber: string; publicToken: string }
  | { kind: "conflict"; validation: CartValidation };

export async function createOrder(
  db: Firestore,
  params: CreateOrderParams,
): Promise<CreateOrderOutcome> {
  const { idempotencyKey, lines, customer, delivery, method, reservationHours } = params;
  const now = params.now ?? Date.now();

  /*
    `cash_on_delivery`-ს გარე გადახდა არ აქვს, ანუ შეკვეთა მაშინვე
    მენეჯერის ხელშია. დანარჩენები ბანკის პასუხს ელოდებიან — და სწორედ
    ისინი იჭერენ მარაგს ვადით (იხ. `OrderStock`). თუ COD-საც ვადას
    მივცემდით, cron მას 24 საათში „მიტოვებულად" გამოაცხადებდა, მაშინ
    როცა კურიერი უკვე გზაში იქნებოდა.
  */
  const needsExternalPayment = method !== "cash_on_delivery";
  const reservedUntil = needsExternalPayment
    ? now + Math.max(1, reservationHours) * HOUR_MS
    : null;

  return db.runTransaction(async (t) => {
    const keyRef = db.collection("orderKeys").doc(idempotencyKey);
    const counterRef = db.collection("counters").doc("orders");
    const productRefs = lines.map((l) => db.collection("products").doc(l.productId));

    /*
      ⚠ ტრანზაქციაში ყველა წაკითხვა ჩაწერამდე უნდა მოხდეს — ამიტომ
      გასაღები, მრიცხველი და პროდუქტები ერთ პაკეტში მიდის.
    */
    const snaps = await t.getAll(keyRef, counterRef, ...productRefs);
    const keySnap = snaps[0];
    const counterSnap = snaps[1];
    const productSnaps = snaps.slice(2);

    /*
      იდემპოტენტობა: იმავე გასაღებით მეორე მოთხოვნა არსებულ შეკვეთას
      აბრუნებს. ღილაკზე ორჯერ დაწკაპუნება ან ქსელის გამეორება მარაგს
      მეორედ არ ჭრის და მეორე ნომერს არ გასცემს.

      გასაღები დოკუმენტის *სახელია* და არა ველი — ასე შემოწმება ერთი
      წაკითხვაა და არა მოთხოვნა ინდექსით.
    */
    if (keySnap.exists) {
      const d = keySnap.data() ?? {};
      return {
        kind: "duplicate" as const,
        orderId: typeof d.orderId === "string" ? d.orderId : "",
        orderNumber: typeof d.orderNumber === "string" ? d.orderNumber : "",
        publicToken: typeof d.publicToken === "string" ? d.publicToken : "",
      };
    }

    const products: DocRecord[] = productSnaps.map((doc) => ({
      id: doc.id,
      data: doc.exists ? (doc.data() ?? {}) : null,
    }));

    const categoryIds = collectCategoryIds(products);
    const cartAllowed = new Set<string>();

    /* მსხვილგაბარიტიანი — მიწოდებას ოპერატორი ათანხმებს, იხ. `quoteDelivery` */
    const bulky = new Set<string>();

    if (categoryIds.length > 0) {
      const categorySnaps = await t.getAll(
        ...categoryIds.map((id) => db.collection("categories").doc(id)),
      );
      for (const doc of categorySnaps) {
        const data = doc.exists ? doc.data() : null;
        if (categoryAllowsCart(data)) cartAllowed.add(doc.id);
        if (categoryIsBulky(data)) bulky.add(doc.id);
      }
    }

    /*
      ⚠ კალათა ხელახლა მოწმდება იმავე წესებით, რითაც `/api/cart/validate`
      (`lib/cart-rules.ts`). თუ რამე შეიცვალა მას შემდეგ, რაც მომხმარებელმა
      ეკრანზე ნახა — ფასი, მარაგი, კატეგორიის რეჟიმი — შეკვეთა **არ
      იქმნება**. ადამიანმა ჯერ უნდა დაინახოს, რა შეიცვალა.
    */
    const validation = buildValidation(lines, products, cartAllowed, [], bulky);
    if (!isCartUnchanged(validation)) {
      return { kind: "conflict" as const, validation };
    }

    /*
      ⚠ მიწოდება ვალიდაციის **შემდეგ** ითვლება: უფასოს ზღვარი
      (`freeFrom`) სერვერზე დათვლილ ჯამს ეყრდნობა და არა იმას, რაც
      ბრაუზერმა თქვა. სხვაგვარად localStorage-ის შეცვლით უფასო
      მიწოდების მიღება იქნებოდა შესაძლებელი.
    */
    const deliveryQuote = quoteDelivery(delivery.region, validation.subtotal, validation.hasBulky);

    // ── აქედან ჩაწერები ──

    const previous = counterSnap.data()?.value;
    const seq = (typeof previous === "number" && previous > 0 ? previous : 0) + 1;
    const orderNumber = formatOrderNumber(seq, new Date(now));
    const publicToken = newPublicToken();
    const orderRef = db.collection("orders").doc();

    t.set(counterRef, { value: seq, updatedAt: FieldValue.serverTimestamp() }, { merge: true });

    /*
      მარაგი მხოლოდ იქ იჭრება, სადაც რიცხვად ითვლება. `inStock` განზრახ
      არ იცვლება: ის ეტაპი I-ის ხელით ველია და ორივეს ერთდროული მართვა
      ორ ჭეშმარიტებას შექმნიდა. კალათა ისედაც `stockQty === 0`-ს
      ამოწურულად თვლის.
    */
    for (const [index, line] of validation.lines.entries()) {
      const data = products[index]?.data;
      if (typeof data?.stockQty !== "number") continue;
      t.update(productRefs[index], { stockQty: Math.trunc(data.stockQty) - line.qty });
    }

    /* snapshot-ისთვის საჭირო ველები, რომლებიც `CartLineView`-ში არ შედის */
    const dataById = new Map(products.map((p) => [p.id, p.data]));

    const order: Omit<Order, "id"> = {
      orderNumber,
      publicToken,
      idempotencyKey,
      items: validation.lines.map((l) => ({
        productId: l.productId,
        slug: l.slug,
        sku:
          typeof dataById.get(l.productId)?.sku === "string"
            ? (dataById.get(l.productId)!.sku as string)
            : "",
        title: l.title,
        categoryId: l.categoryId,
        purchaseMode: "cart",
        unitPrice: l.unitPrice,
        qty: l.qty,
        lineTotal: l.lineTotal,
        imageUrl: l.imageUrl,
      })),
      customer,
      delivery,
      payment: {
        method,
        // ფაზა 3: პროვაიდერს რეესტრი აირჩევს გადამისამართების მომენტში
        providerId: null,
        status: "pending",
        externalOrderCode: null,
        providerStatus: null,
        providerAmount: null,
        redirectUrl: null,
        /*
          ⚠ საკომისიო აქ 0-ია და ეს ხარვეზი არ არის: პროვაიდერი ჯერ
          არჩეული არ არის (`providerId: null`), ანუ არც მისი პირობა
          ვიცით. ნამდვილ ციფრს `lib/start-payment.ts` წერს
          გადამისამართების მომენტში, `settings/payments`-იდან.
          `cash_on_delivery` 0-ზე რჩება — მას საკომისიო არ აქვს.
        */
        feeRate: 0,
        checkedAt: null,
        pollNextAt: null,
        attempts: [],
        events: [{ at: now, status: "pending", source: "checkout" }],
      },
      stock: {
        state: needsExternalPayment ? "reserved" : "committed",
        reservedUntil,
        changedAt: now,
      },
      orderStatus: "new",
      subtotal: validation.subtotal,
      /*
        ⚠ მიწოდების წესი `lib/delivery.ts`-შია და აქ არ მეორდება:
        checkout-ის ეკრანი იმავე ფუნქციას იძახებს, ანუ მყიდველი
        შეკვეთამდე ზუსტად იმ ციფრს ხედავს, რაც ბაზაში ჩაიწერება.

        ⚠ 2026-09-17-მდე აქ უპირობოდ `deliveryFee: 0, pending: true`
        ეწერა — თბილისშიც. ეს ჩვენსავე გამოქვეყნებულ პირობას
        ეწინააღმდეგებოდა (`content/legal.ts` §3: თბილისში 150 ₾-დან
        უფასოა), ანუ 865-ლარიან შეკვეთაზეც კი მყიდველი ვერ იგებდა, რომ
        მიწოდება უფასო აქვს.

        ⚠ ბანკს **მაინც მხოლოდ `subtotal` მიდის** და არა `total`:
        იხ. `lib/start-payment.ts`. მიწოდება განვადებით არასოდეს
        ფინანსდება — მყიდველი მას ცალკე ხურავს.
      */
      deliveryFee: deliveryQuote.fee,
      deliveryFeePending: deliveryQuote.pending,
      total: validation.subtotal + deliveryQuote.fee,
      createdAt: now,
      updatedAt: now,
    };

    t.set(orderRef, order);
    t.set(keyRef, {
      orderId: orderRef.id,
      orderNumber,
      publicToken,
      createdAt: FieldValue.serverTimestamp(),
    });

    return { kind: "created" as const, orderId: orderRef.id, orderNumber, publicToken };
  });
}
