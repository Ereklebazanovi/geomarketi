import { verifyAdmin } from "@/lib/admin-auth";
import { getAdminDb } from "@/lib/firebase-admin";
import { mapOrder } from "@/lib/mappers";
import {
  buildOrdersCsv,
  exportFileName,
  MAX_EXPORT_ROWS,
  resolveExportRange,
} from "@/lib/order-export";

/**
 * შეკვეთების ექსპორტი CSV-ად — `?from=YYYY-MM-DD&to=YYYY-MM-DD`, ორივე
 * დღე ჩათვლით, თბილისის დროით.
 *
 * ⚠ **კვოტა.** მოთხოვნა ერთ ველზეა (`createdAt`: დიაპაზონი + დალაგება),
 * ანუ კომპოზიტური ინდექსი არ სჭირდება და მხოლოდ პერიოდის შეკვეთებს
 * კითხულობს. `limit(MAX + 1)` ზღვარს ერთი დამატებითი წაკითხვით ამოწმებს
 * და მთელ კოლექციას არასოდეს ეხება.
 *
 * ⚠ `createdAt` რიცხვია (`lib/create-order.ts`). Firestore-ში რიცხვი და
 * Timestamp სხვადასხვა ტიპია და დიაპაზონი მათ არ აერთიანებს — თუ ოდესმე
 * შეკვეთა Timestamp-ით ჩაიწერა, ის აქ არ მოხვდება.
 *
 * ⚠ ფაილი პერსონალურ მონაცემებს შეიცავს (სახელი, ტელეფონი, მისამართი):
 * `verifyAdmin` და `no-store`, რომ არც ბრაუზერმა და არც CDN-მა არ შეინახოს.
 */
export async function GET(request: Request) {
  const uid = await verifyAdmin(request);
  if (!uid) {
    return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const resolved = resolveExportRange(params.get("from") ?? "", params.get("to") ?? "");
  if (!resolved.ok) {
    return Response.json({ error: resolved.error }, { status: 400 });
  }
  const { range } = resolved;

  try {
    const snap = await getAdminDb()
      .collection("orders")
      .where("createdAt", ">=", range.start)
      .where("createdAt", "<", range.end)
      .orderBy("createdAt", "asc")
      .limit(MAX_EXPORT_ROWS + 1)
      .get();

    if (snap.size > MAX_EXPORT_ROWS) {
      return Response.json(
        {
          error: `პერიოდში ${MAX_EXPORT_ROWS}-ზე მეტი შეკვეთაა. აირჩიე უფრო მოკლე პერიოდი.`,
        },
        { status: 422 },
      );
    }

    const csv = buildOrdersCsv(snap.docs.map(mapOrder));

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${exportFileName(range)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[admin] ექსპორტი ჩავარდა", { range, err });
    return Response.json({ error: "ექსპორტი ვერ შესრულდა" }, { status: 500 });
  }
}
