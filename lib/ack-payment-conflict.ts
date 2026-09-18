import { type Firestore } from "firebase-admin/firestore";
import { hasPaymentConflict } from "./order-status.ts";
import type { Order, PaymentConflictAck } from "../types/index.ts";

/**
 * შეუსაბამობის ბანერის ხელით დახურვა — „ვნახე და მოვაგვარე".
 *
 * ⚠ რატომ სჭირდება ხელით დახურვა საერთოდ: ბანერი თავისით ქრება, როგორც
 * კი ბანკის სტატუსი მოგვარებას ასახავს (`cancelled`, `refunded`). ერთი
 * გამონაკლისია `settled` — ის საბოლოოა, პოლინგი ჩერდება და სტატუსი
 * აღარასოდეს შეიცვლება. ასეთ შეკვეთაზე ბანერს გამოსავალი არ ექნებოდა
 * და მენეჯერი მას ერთ კვირაში საერთოდ ვეღარ დაინახავდა — ყოველდღიური
 * ცრუ განგაში ზუსტად ისევე კლავს ყურადღებას, როგორც სიჩუმე.
 *
 * ⚠ დახურვა **გადახდის მიმდინარე სტატუსს** იმახსოვრებს და არა უბრალოდ
 * დროს: შემდგომი ცვლილება (`committed` → `settled`) ახალი ფაქტია და
 * ბანერს ისევ ხსნის. იხ. `PaymentConflictAck`.
 *
 * ⚠ არარსებულ შეუსაბამობას ვერავინ დახურავს: პირობა ტრანზაქციის შიგნით
 * მოწმდება. თორემ ძველი ეკრანიდან გაგზავნილი მოთხოვნა შეკვეთას ისეთ
 * დათანხმებას მიაწერდა, რომელსაც საგანი არ აქვს.
 */

export type AckOutcome =
  | { kind: "acked"; paymentStatus: string }
  | { kind: "rejected"; reason: string };

export async function ackPaymentConflict(
  db: Firestore,
  orderId: string,
  by: string,
  now: number = Date.now(),
): Promise<AckOutcome> {
  const ref = db.collection("orders").doc(orderId);

  return db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    if (!snap.exists) return { kind: "rejected" as const, reason: "შეკვეთა ვერ მოიძებნა" };

    const order = { id: snap.id, ...(snap.data() as Omit<Order, "id">) } as Order;
    const paymentStatus = order.payment.status;

    if (!hasPaymentConflict(paymentStatus, order.orderStatus, order.conflictAck?.paymentStatus)) {
      return { kind: "rejected" as const, reason: "შეუსაბამობა არ არის" };
    }

    const ack: PaymentConflictAck = { at: now, by, paymentStatus };

    t.update(ref, { conflictAck: ack, updatedAt: now });

    return { kind: "acked" as const, paymentStatus };
  });
}
