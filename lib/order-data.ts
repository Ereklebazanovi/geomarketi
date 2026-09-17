import "server-only";
import { getAdminDb } from "@/lib/firebase-admin";
import { mapOrder } from "@/lib/mappers";
import type { Order } from "@/types";

/**
 * შეკვეთის წაკითხვა საჯარო ტოკენით.
 *
 * ⚠ ეს ფუნქცია განზრახ **არ** არის `lib/server-data.ts`-ში: იქ ყველა
 * წაკითხვა პროცესის დონეზე იმახსოვრება (`memo`, TTL 60 წამი), რაც
 * კატალოგისთვის სწორია და შეკვეთისთვის საშიში. მყიდველი გვერდს სწორედ
 * იმიტომ განაახლებს, რომ ახალი სტატუსი ნახოს — ქეშიდან მოწოდებული ძველი
 * მდგომარეობა ამ გვერდის ერთადერთ დანიშნულებას გააცრუებდა.
 *
 * ⚠ ტოკენის ფორმატი ჯერ ლოკალურად მოწმდება. ეს არ არის მხოლოდ
 * ოპტიმიზაცია: ნებისმიერი ნაგავი პირდაპირ Firestore-ის მოთხოვნად
 * იქცეოდა, ანუ მისამართის შემთხვევითი კრეფაც კი კვოტას ხარჯავდა.
 */
/**
 * შეკვეთა იდენტიფიკატორით — სერვერული ნაკადებისთვის (წერილები, პანელი).
 *
 * ⚠ ტოკენით ძებნისგან განსხვავებით ეს პირდაპირი წაკითხვაა და არა
 * მოთხოვნა: ერთი დოკუმენტი, ინდექსის გარეშე.
 */
export async function getOrderById(orderId: string): Promise<Order | null> {
  if (!orderId) return null;
  const doc = await getAdminDb().collection("orders").doc(orderId).get();
  return doc.exists ? mapOrder(doc) : null;
}

export async function getOrderByPublicToken(token: string): Promise<Order | null> {
  if (!/^[0-9a-f]{32}$/.test(token)) return null;

  const snap = await getAdminDb()
    .collection("orders")
    .where("publicToken", "==", token)
    .limit(1)
    .get();

  if (snap.empty) return null;
  return mapOrder(snap.docs[0]);
}
