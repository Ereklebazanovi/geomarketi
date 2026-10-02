import { verifyAdmin } from "@/lib/admin-auth";
import { getAdminDb } from "@/lib/firebase-admin";
import { mapOrder, millis } from "@/lib/mappers";
import {
  buildReport,
  compareWindowFor,
  isCompareMode,
  isGranularity,
  pickGranularity,
  type AnalyticsResponse,
  type LeadInput,
  type Window,
} from "@/lib/sales-analytics";
import { DAY_MS, resolveDayRange } from "@/lib/tbilisi-time";
import type { Order } from "@/types";

/**
 * ანალიტიკის ანგარიში —
 * `?from=YYYY-MM-DD&to=YYYY-MM-DD[&granularity=day|week|month][&compare=previous|year]`.
 *
 * ⚠ **კვოტა.** ოთხი მოთხოვნა (შეკვეთები და მოთხოვნები × მიმდინარე და
 * შედარების პერიოდი), თითო ერთ ველზე (`createdAt`) — კომპოზიტური ინდექსი
 * არ სჭირდება. თითო დოკუმენტი = ერთი წაკითხვა. „შარშანდელთან" რეჟიმში
 * ორი ჩარჩო ერთმანეთს არ ეხება, ამიტომ შუა თვეები **არ** იკითხება.
 *
 * ⚠ რატომ არა დღიური ჯამები (2026-10-02): მიმდინარე მოცულობაზე ერთი
 * გახსნა ასობით წაკითხვაც არ არის, ჯამების სისტემა კი ცალკე cron-ს,
 * backfill-ს და სინქრონიზაციას მოითხოვს. როცა ზღვარს მივუახლოვდებით,
 * წყარო ჯამებზე გადავა — `buildReport` და ეკრანი უცვლელი დარჩება.
 *
 * ⚠ ზღვარზე მეტზე **უარია** და არა ჩუმად მოჭრა: ნაწილობრივ წაკითხული
 * პერიოდი არასწორ ციფრებს აჩვენებდა და ამას ვერავინ შეამჩნევდა.
 */

const MAX_ANALYTICS_DAYS = 366;
const MAX_DOCS = 5000;

class TooManyDocs extends Error {}

/**
 * ერთი კოლექცია, ერთი ჩარჩო.
 *
 * ⚠ `asDate`: შეკვეთის `createdAt` რიცხვია (`lib/create-order.ts`),
 * მოთხოვნისა კი Timestamp (`/api/leads` → `serverTimestamp()`). Firestore
 * ტიპებს არ ურევს — რიცხვით ფილტრი Timestamp-იან დოკუმენტს ვერ იპოვის.
 */
async function readWindow(collection: "orders" | "leads", w: Window) {
  const asDate = collection === "leads";
  const snap = await getAdminDb()
    .collection(collection)
    .where("createdAt", ">=", asDate ? new Date(w.start) : w.start)
    .where("createdAt", "<", asDate ? new Date(w.end) : w.end)
    .limit(MAX_DOCS + 1)
    .get();
  if (snap.size > MAX_DOCS) throw new TooManyDocs();
  return snap.docs;
}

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

  const { range } = resolved;
  const days = Math.round((range.end - range.start) / DAY_MS);
  const requested = params.get("granularity");
  const granularity = isGranularity(requested) ? requested : pickGranularity(days);
  const compareParam = params.get("compare");
  const mode = isCompareMode(compareParam) ? compareParam : "previous";

  const window: Window = { start: range.start, end: range.end };
  const compare = compareWindowFor(range, mode);

  try {
    const [ordersNow, ordersBefore, leadsNow, leadsBefore] = await Promise.all([
      readWindow("orders", window),
      readWindow("orders", compare),
      readWindow("leads", window),
      readWindow("leads", compare),
    ]);

    /*
      ⚠ დუბლიკატები id-ით იჭრება: 366-დღიანი პერიოდი შარშანდელს ერთი დღით
      შეიძლება გადაეფაროს (ნაკიანი წელი), და ერთი შეკვეთა ორჯერ ჩაითვლებოდა.
    */
    const orders = new Map<string, Order>();
    for (const doc of [...ordersNow, ...ordersBefore]) orders.set(doc.id, mapOrder(doc));

    const leads = new Map<string, LeadInput>();
    for (const doc of [...leadsNow, ...leadsBefore]) {
      const d = doc.data();
      leads.set(doc.id, {
        createdAt: millis(d.createdAt),
        productId: typeof d.productId === "string" ? d.productId : "",
        productTitle: typeof d.productTitle === "string" ? d.productTitle : "",
        status: d.status === "done" ? "done" : "new",
      });
    }

    const report = buildReport([...orders.values()], window, granularity, {
      compare,
      leads: [...leads.values()],
    });

    const body: AnalyticsResponse = {
      ...report,
      range: { from: range.from, to: range.to },
      compare: { mode, from: compare.from, to: compare.to },
    };

    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof TooManyDocs) {
      return Response.json(
        { error: "პერიოდში ძალიან ბევრი ჩანაწერია — აირჩიე უფრო მოკლე პერიოდი." },
        { status: 422 },
      );
    }
    console.error("[admin] ანალიტიკა ჩავარდა", { range, mode, err });
    return Response.json({ error: "ანალიტიკა ვერ ჩაიტვირთა" }, { status: 500 });
  }
}
