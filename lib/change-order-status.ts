import { type Firestore } from "firebase-admin/firestore";
import { appendStatusEvent } from "./orders.ts";
import { checkTransition } from "./order-status.ts";
import { applyStockRelease, readStockForRelease } from "./poll-payment.ts";
import type { Order, OrderStatus, OrderStatusEvent } from "../types/index.ts";

/**
 * შეკვეთის მდგომარეობის ხელით შეცვლა.
 *
 * ⚠ რატომ არსებობს: 2026-09-18-მდე `orderStatus` კოდში მხოლოდ ორ ადგილას
 * იწერებოდა — შექმნისას („ახალი") და ავტომატური ჩავარდნისას
 * („გაუქმებული"/„მიტოვებული"). ხელით შეცვლის გზა არსად იყო, ანუ
 * `confirmed`, `shipped` და `completed` მიუწვდომელი მდგომარეობები იყო.
 * შედეგად პირველივე წარმატებული განვადება „გასაგზავნი" ჩანართში
 * ჩავარდებოდა და იქიდან ვეღარასოდეს გავიდოდა (`needsDispatch`).
 *
 * ⚠ `db` პარამეტრია და `server-only` არ არის — ზუსტად იმავე მიზეზით, რაც
 * `lib/poll-payment.ts`-შია: ტესტმა ემულატორი უნდა გადასცეს.
 *
 * ⚠ პანელი ამას პირდაპირ ვერ აკეთებს: `firestore.rules`-ით `orders`-ზე
 * `write: if false` ადმინისთვისაც. ეს განზრახაა — თორემ გადასვლების
 * წესებს ბრაუზერიდან გვერდს აუვლიდნენ.
 */

export type StatusChangeOutcome =
  | { kind: "changed"; from: OrderStatus; to: OrderStatus; stockReleased: boolean }
  | { kind: "unchanged"; status: OrderStatus }
  | { kind: "rejected"; reason: string };

/**
 * @param by ადმინის uid (`verifyAdmin`-ის შედეგი) — ჟურნალში ესეც იწერება
 */
export async function changeOrderStatus(
  db: Firestore,
  orderId: string,
  to: OrderStatus,
  by: string,
  now: number = Date.now(),
): Promise<StatusChangeOutcome> {
  const ref = db.collection("orders").doc(orderId);

  return db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    if (!snap.exists) return { kind: "rejected" as const, reason: "შეკვეთა ვერ მოიძებნა" };

    const order = { id: snap.id, ...(snap.data() as Omit<Order, "id">) } as Order;
    const from = order.orderStatus;

    /*
      ⚠ ორჯერ დაწკაპუნება ან ორი მენეჯერი ერთსა და იმავე ეკრანზე: მეორე
      მოთხოვნა ჟურნალში ცრუ ჩანაწერს არ უნდა ტოვებდეს. ტრანზაქციის შიგნით
      შემოწმება იმას ნიშნავს, რომ გადაწყვეტილება **ჩაწერისთანავე** მოქმედ
      მდგომარეობას ეყრდნობა და არა იმას, რაც ეკრანზე ეწერა.
    */
    if (from === to) return { kind: "unchanged" as const, status: from };

    const check = checkTransition(from, to, order.payment.method, order.payment.status);
    if (!check.ok) return { kind: "rejected" as const, reason: check.reason };

    /*
      ⚠ პროდუქტების წაკითხვა ჩაწერამდე — Firestore-ის ტრანზაქციის მკაცრი
      წესი (იგივე თანმიმდევრობაა `lib/poll-payment.ts`-ში).

      ⚠ `committed`-იც ითვლება და არა მხოლოდ `reserved`: კურიერთან
      გადახდაზე მარაგი შექმნისთანავე ჩამოიჭრება (`lib/create-order.ts`),
      ანუ რეზერვის მდგომარეობა იქ საერთოდ არ არსებობს. მხოლოდ
      `reserved`-ზე დაყრდნობა ასეთი შეკვეთის გაუქმებაზე მარაგს ჩუმად
      დაკარგავდა. `released`-ს ორივე სია გამორიცხავს, ანუ ორჯერ დაბრუნება
      შეუძლებელია.
    */
    const release =
      to === "cancelled" ? await readStockForRelease(t, db, order, ["reserved", "committed"]) : null;

    const event: OrderStatusEvent = { at: now, from, to, by };

    const update: Record<string, unknown> = {
      orderStatus: to,
      statusHistory: appendStatusEvent(order.statusHistory ?? [], event),
      updatedAt: now,
    };

    if (release) applyStockRelease(t, release, update, "admin", now);

    t.update(ref, update);

    return { kind: "changed" as const, from, to, stockReleased: release !== null };
  });
}
