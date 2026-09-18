import { ackPaymentConflict } from "@/lib/ack-payment-conflict";
import { verifyAdmin } from "@/lib/admin-auth";
import { getAdminDb } from "@/lib/firebase-admin";

/**
 * შეუსაბამობის ბანერის დახურვა — „ვნახე და მოვაგვარე".
 *
 * ⚠ ცალკე route-ია და არა `status`-ის ნაწილი: ეს **არ არის** მდგომარეობის
 * გადასვლა. შეკვეთა გაუქმებული რჩება და ისტორია არ იცვლება — იცვლება
 * მხოლოდ ის, რომ ადამიანმა ფაქტი ნახა და პასუხისმგებლობა აიღო.
 * გადასვლების ჟურნალში მისი ჩაწერა იქ ცრუ ჩანაწერს გააჩენდა.
 *
 * ⚠ თავად პირობას სერვერი ამოწმებს ტრანზაქციის შიგნით
 * (`lib/ack-payment-conflict.ts`) — ღილაკის დამალვა დაცვა არ არის.
 */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/admin/orders/[id]/ack-conflict">,
) {
  const uid = await verifyAdmin(request);
  if (!uid) {
    return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!id) return Response.json({ error: "შეკვეთა მითითებული არ არის" }, { status: 400 });

  try {
    const outcome = await ackPaymentConflict(getAdminDb(), id, uid);

    // იგივე მიზეზი, რაც `status`-ში: დამოუკიდებელი კვალი შეკვეთის დოკუმენტის გარეთ
    console.info("[admin] შეუსაბამობის დახურვა", { id, uid, kind: outcome.kind });

    return Response.json(outcome);
  } catch (err) {
    console.error("[admin] შეუსაბამობის დახურვა ჩავარდა", { id, err });
    return Response.json({ error: "ვერ შესრულდა" }, { status: 500 });
  }
}
