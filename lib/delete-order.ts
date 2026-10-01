import { type Firestore } from "firebase-admin/firestore";
import { orderDeleteBlock } from "./order-status.ts";
import type { Order } from "../types/index.ts";

/**
 * შეკვეთის სამუდამოდ წაშლა პანელიდან.
 *
 * ⚠ ვის რა შეიძლება, `orderDeleteBlock` წყვეტს (`lib/order-status.ts`) —
 * იგივე წესი პანელის ღილაკსაც ხატავს. აქ ის **ტრანზაქციის შიგნით**
 * მოწმდება: ეკრანზე ნანახი მდგომარეობა შეიძლება უკვე ძველი იყოს (cron-მა
 * წამის წინ ბანკის ახალი სტატუსი ჩაწერა).
 *
 * ⚠ რა იშლება ერთად:
 * - `orders/{id}` — თავად შეკვეთა, მყიდველის მონაცემებით;
 * - `orderKeys/{idempotencyKey}` — თორემ ძველი ბრაუზერის განმეორებითი
 *   მოთხოვნა „დუბლიკატად" ჩაითვლებოდა და არარსებულ შეკვეთაზე მიუთითებდა.
 *
 * ⚠ რა რჩება: `deletedOrders/{id}` — **პერსონალური მონაცემების გარეშე**:
 * ნომერი, თანხა, სტატუსები, ვინ და როდის წაშალა. მენეჯერების გუნდში
 * ეს ერთადერთი პასუხია კითხვაზე „სად წავიდა GM26090014?".
 *
 * ⚠ მრიცხველი (`counters/orders`) **არ მცირდება**. ნომერი ხელახლა არ
 * გაიცემა: კრედო `orderCode`-ის მუდმივ უნიკალურობას ითხოვს და იგივე
 * ნომრით ახალი განაცხადი „duplicated data"-ს მიიღებდა. ნომრებში ხვრელი
 * წაშლის ნორმალური კვალია.
 *
 * ⚠ `db` პარამეტრია — ტესტი ემულატორს გადასცემს (იგივე, რაც
 * `lib/change-order-status.ts`-ში).
 */

export type DeleteOrderOutcome =
  | { kind: "deleted"; orderNumber: string }
  | { kind: "not_found" }
  | { kind: "blocked"; reason: string };

/** `orderKeys`-ის დოკუმენტის სახელი — მხოლოდ ის, რაც `/api/orders`-მა შეიძლება ჩაწეროს */
function isSafeDocId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 128 && !value.includes("/");
}

/**
 * @param by ადმინის uid (`verifyAdmin`-ის შედეგი)
 */
export async function deleteOrder(
  db: Firestore,
  orderId: string,
  by: string,
  now: number = Date.now(),
): Promise<DeleteOrderOutcome> {
  const ref = db.collection("orders").doc(orderId);

  return db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    if (!snap.exists) return { kind: "not_found" as const };

    const order = snap.data() as Partial<Order>;
    const payment = order.payment ?? ({} as Order["payment"]);

    const reason = orderDeleteBlock({
      orderStatus: order.orderStatus ?? "new",
      method: payment.method ?? "cash_on_delivery",
      paymentStatus: payment.status ?? "pending",
      stockState: order.stock?.state,
    });
    if (reason) return { kind: "blocked" as const, reason };

    const orderNumber = typeof order.orderNumber === "string" ? order.orderNumber : orderId;

    t.delete(ref);
    if (isSafeDocId(order.idempotencyKey)) {
      t.delete(db.collection("orderKeys").doc(order.idempotencyKey));
    }
    t.set(db.collection("deletedOrders").doc(orderId), {
      orderNumber,
      total: typeof order.total === "number" ? order.total : 0,
      orderStatus: order.orderStatus ?? null,
      paymentMethod: payment.method ?? null,
      paymentStatus: payment.status ?? null,
      createdAt: typeof order.createdAt === "number" ? order.createdAt : null,
      deletedAt: now,
      deletedBy: by,
    });

    return { kind: "deleted" as const, orderNumber };
  });
}
