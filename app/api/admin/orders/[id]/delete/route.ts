import { verifyAdmin } from "@/lib/admin-auth";
import { deleteOrder } from "@/lib/delete-order";
import { getAdminDb } from "@/lib/firebase-admin";

/**
 * შეკვეთის სამუდამოდ წაშლა — **მხოლოდ პანელიდან**.
 *
 * ⚠ რა შეიძლება წაიშალოს, `orderDeleteBlock` წყვეტს (`lib/order-status.ts`);
 * რა იშლება ერთად და რა რჩება — `lib/delete-order.ts`.
 *
 * ⚠ `orders` Firestore-ის წესებით ადმინისთვისაც ჩაუწერელია, ამიტომ
 * პანელი პირდაპირ ვერ წაშლის და ამ გზაზე გადის.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/admin/orders/[id]/delete">) {
  const uid = await verifyAdmin(request);
  if (!uid) {
    return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!id) return Response.json({ error: "შეკვეთა მითითებული არ არის" }, { status: 400 });

  try {
    const outcome = await deleteOrder(getAdminDb(), id, uid);

    if (outcome.kind === "not_found") {
      return Response.json({ error: "შეკვეთა ვერ მოიძებნა" }, { status: 404 });
    }
    if (outcome.kind === "blocked") {
      return Response.json({ error: outcome.reason }, { status: 409 });
    }

    return Response.json(outcome);
  } catch (err) {
    console.error("[admin] შეკვეთის წაშლა ჩავარდა", { id, err });
    return Response.json({ error: "წაშლა ვერ შესრულდა" }, { status: 500 });
  }
}
