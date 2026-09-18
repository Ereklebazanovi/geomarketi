import { verifyAdmin } from "@/lib/admin-auth";
import { editOrder, type OrderPatch } from "@/lib/edit-order";
import { getAdminDb } from "@/lib/firebase-admin";

/**
 * შეკვეთის ხელით რედაქტირება — მიწოდების ფასი და მენეჯერის შენიშვნა.
 *
 * ⚠ ერთი route ორივე ველზე და არა ორი: პანელს შეუძლია ან ერთი გაგზავნოს,
 * ან ორივე, და ცვლილება ერთ ტრანზაქციაში ჯდება. ახალი რედაქტირებადი
 * ველი აქვე დაემატება, ახალი მისამართის გარეშე.
 *
 * ⚠ ველი მხოლოდ მაშინ იცვლება, როცა სხეულში **ცხადად მოვიდა**.
 * `undefined` ნიშნავს „არ მეხება" და არა „გაასუფთავე" — თორემ შენიშვნის
 * შენახვა მიწოდების ფასს ჩუმად წაშლიდა.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/admin/orders/[id]/edit">) {
  const uid = await verifyAdmin(request);
  if (!uid) {
    return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!id) return Response.json({ error: "შეკვეთა მითითებული არ არის" }, { status: 400 });

  const body: unknown = await request.json().catch(() => null);
  const raw = (body ?? {}) as { deliveryFee?: unknown; adminNote?: unknown };

  const patch: OrderPatch = {};
  if (typeof raw.deliveryFee === "number") patch.deliveryFee = raw.deliveryFee;
  if (typeof raw.adminNote === "string") patch.adminNote = raw.adminNote;

  if (Object.keys(patch).length === 0) {
    return Response.json({ error: "შესაცვლელი არაფერია" }, { status: 400 });
  }

  try {
    const outcome = await editOrder(getAdminDb(), id, patch, uid);

    // იგივე მიზეზი, რაც `status`-ში: დამოუკიდებელი კვალი დოკუმენტის გარეთ
    console.info("[admin] რედაქტირება", { id, uid, kind: outcome.kind });

    return Response.json(outcome);
  } catch (err) {
    console.error("[admin] რედაქტირება ჩავარდა", { id, err });
    return Response.json({ error: "ვერ შესრულდა" }, { status: 500 });
  }
}
