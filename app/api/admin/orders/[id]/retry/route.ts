import { verifyAdmin } from "@/lib/admin-auth";
import { getAdminDb } from "@/lib/firebase-admin";
import { mapPaymentSettings } from "@/lib/mappers";
import { pickProvider, providerFeeRate } from "@/lib/payments/registry";
import { startPayment } from "@/lib/start-payment";

/**
 * ახალი გადახდის ბმული არსებულ შეკვეთაზე — **მხოლოდ პანელიდან**.
 *
 * ⚠ რატომ არსებობს საერთოდ. კრედოს ბმული შეიძლება მკვდარი აღმოჩნდეს:
 * 2026-09-17-ს, პირველივე ცოცხალ შეკვეთაზე (`GM26090001A1`), თანხმობის
 * ეკრანმა დააბრუნა `NOTIFICATIONS.ORDER_IS_ALREADY_RECEIVED`, სტატუსის
 * API კი 36 წუთის შემდეგაც `404 no data` — ანუ განაცხადი ბანკის მხარეს
 * არც შექმნილა. მყიდველისთვის ეს ჩიხია: შეკვეთის გვერდზე „გადახდის
 * გაგრძელება" იმავე მკვდარ ბმულს ხსნის. ერთადერთი გამოსავალი ახალი
 * `orderCode`-ია (`GM26090001A2`).
 *
 * ⚠ **მყიდველს ეს ღილაკი არ აქვს და განზრახ.** ავტომატური ან თავისუფალი
 * ხელახალი ცდა ერთსა და იმავე ადამიანზე რამდენიმე საკრედიტო განაცხადს
 * შექმნიდა. გადაწყვეტილებას ადამიანი იღებს, რომელმაც ჯერ სტატუსი
 * შეამოწმა. თინათინ კაპანაძეს (კრედო) გაეგზავნა კითხვა, დასაშვებია თუ
 * არა მეორე განაცხადი და რომელი სტატუსის შემდეგ — პასუხის მიღების შემდეგ
 * პირობა `startPayment`-ში დაზუსტდება.
 *
 * ⚠ თავად დაცვა `startPayment`-შია და არა აქ: `LIVE_APPLICATION_STATUSES`
 * კრძალავს ახალ მცდელობას, სანამ ბანკში ცოცხალი განაცხადი დგას
 * (`approved`, `committed`), ხოლო `isTerminal` — დასრულებულზე. ასე
 * ნებისმიერი მომავალი გამომძახებელი იმავე წესს დაემორჩილება.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/admin/orders/[id]/retry">) {
  const uid = await verifyAdmin(request);
  if (!uid) {
    return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!id) return Response.json({ error: "შეკვეთა მითითებული არ არის" }, { status: 400 });

  const db = getAdminDb();

  try {
    const settings = mapPaymentSettings(await db.collection("settings").doc("payments").get());

    const result = await startPayment(
      db,
      id,
      (order) => pickProvider(order.payment.method, order.subtotal, settings),
      Date.now(),
      { force: true, source: "admin", feeRateFor: (id) => providerFeeRate(settings, id) },
    );

    return Response.json(result);
  } catch (err) {
    console.error("[admin] ახალი ბმულის გენერაცია ჩავარდა", { id, err });
    return Response.json({ error: "ვერ შესრულდა" }, { status: 500 });
  }
}
