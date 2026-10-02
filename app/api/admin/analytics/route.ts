import { verifyAdmin } from "@/lib/admin-auth";
import { getAdminDb } from "@/lib/firebase-admin";
import { mapOrder } from "@/lib/mappers";
import { buildReport, isGranularity, pickGranularity } from "@/lib/sales-analytics";
import { DAY_MS, resolveDayRange } from "@/lib/tbilisi-time";

/**
 * ანალიტიკის ანგარიში — `?from=YYYY-MM-DD&to=YYYY-MM-DD[&granularity=day|week|month]`.
 *
 * ⚠ **კვოტა.** ერთი მოთხოვნა, ერთ ველზე (`createdAt`), ორივე პერიოდზე
 * ერთად (მიმდინარე + იმავე სიგრძის წინა). თითო შეკვეთა = ერთი წაკითხვა;
 * კომპოზიტური ინდექსი არ სჭირდება. ყველა ციფრი `lib/sales-analytics.ts`-ში
 * ითვლება.
 *
 * ⚠ რატომ არა დღიური ჯამები (2026-10-02): მიმდინარე მოცულობაზე (ათეულობით
 * შეკვეთა თვეში) ერთი გახსნა ასობით წაკითხვაც არ არის, ჯამების სისტემა
 * კი ცალკე cron-ს, backfill-ს და სინქრონიზაციას მოითხოვს. როცა ზღვარს
 * (`MAX_ANALYTICS_ORDERS`) მივუახლოვდებით, წყარო ჯამებზე გადავა —
 * `buildReport` და ეკრანი უცვლელი დარჩება.
 *
 * ⚠ ზღვარზე მეტზე **უარია** და არა ჩუმად მოჭრა: ნაწილობრივ წაკითხული
 * პერიოდი არასწორ ციფრებს აჩვენებდა და ამას ვერავინ შეამჩნევდა.
 */

const MAX_ANALYTICS_DAYS = 366;
const MAX_ANALYTICS_ORDERS = 5000;

export async function GET(request: Request) {
  const uid = await verifyAdmin(request);
  if (!uid) {
    return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const resolved = resolveDayRange(params.get("from") ?? "", params.get("to") ?? "", MAX_ANALYTICS_DAYS);
  if (!resolved.ok) {
    return Response.json({ error: resolved.error }, { status: 400 });
  }

  const { start, end } = resolved.range;
  const days = Math.round((end - start) / DAY_MS);
  const requested = params.get("granularity");
  const granularity = isGranularity(requested) ? requested : pickGranularity(days);

  try {
    const snap = await getAdminDb()
      .collection("orders")
      .where("createdAt", ">=", start - (end - start))
      .where("createdAt", "<", end)
      .orderBy("createdAt", "asc")
      .limit(MAX_ANALYTICS_ORDERS + 1)
      .get();

    if (snap.size > MAX_ANALYTICS_ORDERS) {
      return Response.json(
        { error: "პერიოდში ძალიან ბევრი შეკვეთაა — აირჩიე უფრო მოკლე პერიოდი." },
        { status: 422 },
      );
    }

    const report = buildReport(snap.docs.map(mapOrder), { start, end }, granularity);

    return Response.json(report, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[admin] ანალიტიკა ჩავარდა", { start, end, err });
    return Response.json({ error: "ანალიტიკა ვერ ჩაიტვირთა" }, { status: 500 });
  }
}
