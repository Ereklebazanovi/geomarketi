import { verifyAdmin } from "@/lib/admin-auth";
import { changeOrderStatus } from "@/lib/change-order-status";
import { getAdminDb } from "@/lib/firebase-admin";
import { isOrderStatus } from "@/lib/order-status";

/**
 * შეკვეთის მდგომარეობის ხელით შეცვლა პანელიდან.
 *
 * ⚠ `orders` Firestore-ის წესებით მხოლოდ იკითხება, ჩაწერა ადმინისთვისაც
 * აკრძალულია — ამიტომ პანელი ამ გზაზე გადის. ეს არ არის მხოლოდ
 * ფორმალობა: გადასვლების წესები (`lib/order-status.ts`) და მარაგის
 * დაბრუნება მხოლოდ აქ არსებობს, პირდაპირი ჩაწერა კი ორივეს გვერდს
 * აუვლიდა.
 *
 * ⚠ უარყოფილი გადასვლა `200`-ით ბრუნდება და არა `4xx`-ით — ისევე,
 * როგორც `check-status` და `retry` აბრუნებენ `skipped`/`unavailable`-ს.
 * პანელი ყველა შედეგს ერთი და იმავე `kind`-ით კითხულობს; მხოლოდ ვერ
 * ამოცნობილი შეცდომა იძლევა `500`-ს.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/admin/orders/[id]/status">) {
  const uid = await verifyAdmin(request);
  if (!uid) {
    return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!id) return Response.json({ error: "შეკვეთა მითითებული არ არის" }, { status: 400 });

  const body: unknown = await request.json().catch(() => null);
  const to = (body as { status?: unknown } | null)?.status;

  if (!isOrderStatus(to)) {
    return Response.json({ error: "მდგომარეობა არასწორია" }, { status: 400 });
  }

  try {
    const outcome = await changeOrderStatus(getAdminDb(), id, to, uid);

    /*
      ⚠ ჟურნალი სერვერზეც რჩება: შეკვეთის დოკუმენტი ერთ დღეს შეიძლება
      გასუფთავდეს ან მიგრაცია გაიაროს, Vercel-ის ლოგი კი დამოუკიდებელი
      მტკიცებულებაა იმისა, ვინ რა შეცვალა.
    */
    console.info("[admin] მდგომარეობა", { id, to, uid, kind: outcome.kind });

    return Response.json(outcome);
  } catch (err) {
    console.error("[admin] მდგომარეობის შეცვლა ჩავარდა", { id, to, err });
    return Response.json({ error: "ვერ შესრულდა" }, { status: 500 });
  }
}
