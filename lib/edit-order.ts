import { type Firestore } from "firebase-admin/firestore";
import { roundGel } from "./money.ts";
import { isFinalStatus } from "./order-status.ts";
import { appendEdit, str } from "./orders.ts";
import { MAX_ADMIN_NOTE, MAX_DELIVERY_FEE } from "../types/index.ts";
import type { Order, OrderEdit, OrderEditField } from "../types/index.ts";

/**
 * შეკვეთის ხელით რედაქტირება პანელიდან — მიწოდების ფასი და შენიშვნა.
 *
 * ⚠ რატომ არსებობს: 2026-09-18-მდე ორივე ჩიხი იყო. პანელი წერდა
 * „⚠ მიწოდების ღირებულება შეთანხმებული არ არის — მყიდველს უნდა
 * დაუდასტურო", შეთანხმებულის ჩაწერის გზა კი არსად არსებობდა — ანუ
 * რეგიონული შეკვეთა სამუდამოდ „დასაზუსტებელზე" რჩებოდა და ჯამიც
 * არასწორი იყო. `adminNote` ტიპშიც იყო და `mapOrder`-იც კითხულობდა,
 * მაგრამ მწერალი არასოდეს დაწერილა.
 *
 * ⚠ **`subtotal`-ს არაფერი ეხება.** ბანკს გადამისამართებამდე მხოლოდ ის
 * მიაქვს და მისი შეცვლა შემდეგ შეუძლებელია (იხ. `lib/start-payment.ts`).
 * მიწოდება განვადებით არ ფინანსდება — ის მხოლოდ `total`-ში ჯდება.
 */

export type OrderPatch = {
  deliveryFee?: number;
  adminNote?: string;
};

export type EditOutcome =
  | { kind: "saved"; changed: OrderEditField[] }
  | { kind: "unchanged" }
  | { kind: "rejected"; reason: string };

/**
 * @param by ადმინის uid (`verifyAdmin`-ის შედეგი) — ჟურნალში ესეც იწერება
 */
export async function editOrder(
  db: Firestore,
  orderId: string,
  patch: OrderPatch,
  by: string,
  now: number = Date.now(),
): Promise<EditOutcome> {
  const ref = db.collection("orders").doc(orderId);

  return db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    if (!snap.exists) return { kind: "rejected" as const, reason: "შეკვეთა ვერ მოიძებნა" };

    const order = { id: snap.id, ...(snap.data() as Omit<Order, "id">) } as Order;

    const changed: OrderEditField[] = [];
    const update: Record<string, unknown> = {};
    let edits: OrderEdit[] = Array.isArray(order.edits) ? order.edits : [];

    if (patch.deliveryFee !== undefined) {
      /*
        ⚠ დახურულ შეკვეთაზე ფასი აღარ იცვლება: დასრულებული ან გაუქმებული
        შეკვეთის ჯამი უკვე ბუღალტერიის ციფრია. „გზაშია" კი ჯერ ღიაა —
        კურიერი შეიძლება სწორედ ახლა ათანხმებდეს ადგილზე.
      */
      if (isFinalStatus(order.orderStatus)) {
        return { kind: "rejected" as const, reason: "შეკვეთა დახურულია — ფასი აღარ იცვლება" };
      }

      const fee = roundGel(patch.deliveryFee);

      if (!Number.isFinite(fee) || fee < 0 || fee > MAX_DELIVERY_FEE) {
        return { kind: "rejected" as const, reason: `ფასი 0-დან ${MAX_DELIVERY_FEE} ₾-მდე უნდა იყოს` };
      }

      const wasPending = order.deliveryFeePending === true;

      if (wasPending || fee !== order.deliveryFee) {
        update.deliveryFee = fee;
        update.deliveryFeePending = false;

        /*
          ⚠ ჯამი აქვე გადაითვლება და `subtotal` ხელუხლებელი რჩება —
          სწორედ ეს არის ამ ფაილის ყველაზე მნიშვნელოვანი ხაზი.
        */
        update.total = roundGel((order.subtotal ?? 0) + fee);

        edits = appendEdit(edits, {
          at: now,
          by,
          field: "deliveryFee",
          from: wasPending ? "დასაზუსტებელი" : String(order.deliveryFee ?? 0),
          to: String(fee),
        });

        changed.push("deliveryFee");
      }
    }

    if (patch.adminNote !== undefined) {
      /*
        ⚠ შენიშვნა **დახურულ შეკვეთაზეც** იწერება და განზრახ: სწორედ
        მაშინაა ყველაზე საჭირო („გაუქმდა, რადგან კლიენტმა გადაიფიქრა").
      */
      const note = str(patch.adminNote, MAX_ADMIN_NOTE);
      const before = str(order.adminNote, MAX_ADMIN_NOTE);

      if (note !== before) {
        update.adminNote = note;

        edits = appendEdit(edits, {
          at: now,
          by,
          field: "adminNote",
          from: before || "—",
          to: note || "—",
        });

        changed.push("adminNote");
      }
    }

    if (changed.length === 0) return { kind: "unchanged" as const };

    update.edits = edits;
    update.updatedAt = now;

    t.update(ref, update);

    return { kind: "saved" as const, changed };
  });
}
