import { verifyAdmin } from "@/lib/admin-auth";
import { getAdminDb } from "@/lib/firebase-admin";
import { mapPaymentSettings } from "@/lib/mappers";
import { pickProvider } from "@/lib/payments/registry";
import { pollOrder } from "@/lib/poll-payment";

/**
 * გადახდის სტატუსის ხელით შემოწმება პანელიდან.
 *
 * ⚠ იმავე ლოგიკას იყენებს, რასაც cron (`lib/poll-payment.ts` → `pollOrder`).
 * ორი ასლი იმას ნიშნავდა, რომ პანელიდან შემოწმებას მარაგი სხვანაირად
 * დაებრუნებინა, ვიდრე ავტომატიკას — და შეუსაბამობა მხოლოდ ინვენტარიზაციაზე
 * გამოჩნდებოდა.
 *
 * ⚠ ისტორიაში ჩანაწერი `source: "admin"`-ით მიდის: მოგვიანებით უნდა
 * გაირკვეს, სტატუსი ავტომატურად შეიცვალა თუ ადამიანმა შეამოწმა.
 *
 * ⚠ `orders` Firestore-ის წესებით მხოლოდ იკითხება, ჩაწერა აკრძალულია —
 * ადმინისთვისაც. ამიტომ პანელი ვერ წერს პირდაპირ და ამ გზაზე გადის.
 */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/admin/orders/[id]/check-status">,
) {
  const uid = await verifyAdmin(request);
  if (!uid) {
    return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!id) return Response.json({ error: "შეკვეთა მითითებული არ არის" }, { status: 400 });

  const db = getAdminDb();

  try {
    const settings = mapPaymentSettings(
      await db.collection("settings").doc("payments").get(),
    );

    const outcome = await pollOrder(
      db,
      id,
      (order) => pickProvider(order.payment.method, order.subtotal, settings),
      "admin",
    );

    return Response.json(outcome);
  } catch (err) {
    console.error("[admin] სტატუსის შემოწმება ჩავარდა", { id, err });
    return Response.json({ error: "შემოწმება ვერ შესრულდა" }, { status: 500 });
  }
}
