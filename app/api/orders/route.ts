import { after } from "next/server";
import { LEGAL_UPDATED_AT } from "@/content/legal";
import { parseCartInput } from "@/lib/cart-rules";
import { createOrder } from "@/lib/create-order";
import { getAdminDb } from "@/lib/firebase-admin";
import { isLocale } from "@/lib/i18n";
import { mapPaymentSettings } from "@/lib/mappers";
import { getOrderById } from "@/lib/order-data";
import { sendOrderEmails } from "@/lib/order-email";
import { isValidIdempotencyKey, str } from "@/lib/orders";
import { isValidGeorgianMobile, toStoredPhone } from "@/lib/phone";
import { pickProvider, providerFeeRate } from "@/lib/payments/registry";
import { clientIp, rateLimiter } from "@/lib/rate-limit";
import { consumeQuota } from "@/lib/rate-limit-store";
import { getSiteSettings } from "@/lib/server-data";
import { startPayment } from "@/lib/start-payment";
import { DEFAULT_LOCALE, REGION_IDS, type PaymentMethod } from "@/types";

/**
 * შეკვეთის შექმნა.
 *
 * ⚠ ეს ფაილი მხოლოდ **საზღვარია**: მოთხოვნას ამოწმებს, გადახდის მეთოდის
 * ჩართულობას არკვევს და პასუხს HTTP სტატუსებად თარგმნის. თავად ტრანზაქცია
 * `lib/create-order.ts`-შია, რომ მისი შემოწმება ემულატორზე მოხერხდეს
 * (`npm run test:emulator`) და არა ცოცხალ ბაზაზე.
 *
 * ⚠ Route Handler და არა Server Action: ფულის საზღვარს ცხადი HTTP
 * სტატუსები (409 კონფლიქტზე), rate limit და იდემპოტენტობის გასაღები
 * სჭირდება — სამივე Server Action-ში უხერხულია.
 *
 * ⚠ **fail-closed**: მეთოდი ჩართული უნდა იყოს `settings/payments`-ში.
 * ნაგულისხმევად ყველა გამორთულია (`lib/mappers.ts` → `mapPaymentSettings`),
 * ანუ ამ კოდის განთავსება ცოცხალ საიტზე თავისთავად არაფერს რთავს.
 */

/*
  ორი ფენა განზრახია:
  - მეხსიერების ზღვარი — უფასო პირველი კარიბჭე, აშკარა ნაგავს ბაზამდე არ უშვებს;
  - Firestore-ის ზღვარი — ინსტანციებს შორის საერთო, ფულის გზას იცავს.
  serverless-ზე მარტო პირველი სუსტია: ინსტანციები რამდენიმეა და ცივი
  გაშვება მრიცხველს ნულავს.
*/
const ORDER_WINDOW_MS = 60_000;
const ORDER_MAX_PER_WINDOW = 5;

const limiter = rateLimiter("orders", ORDER_WINDOW_MS, ORDER_MAX_PER_WINDOW);

const MAX_NAME = 100;
const MAX_PHONE = 30;
const MAX_EMAIL = 200;
const MAX_CITY = 100;
const MAX_ADDRESS = 300;
const MAX_COMMENT = 500;

const PAYMENT_METHODS: readonly PaymentMethod[] = ["card", "cash_on_delivery", "installment"];

function bad(error: string, status = 400) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (limiter.limited(ip)) {
    return bad("ძალიან ბევრი მოთხოვნა. სცადეთ ცოტა ხანში.", 429);
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("არასწორი მოთხოვნა");
  const b = body as Record<string, unknown>;

  // ── მოთხოვნის ვალიდაცია ──

  if (!isValidIdempotencyKey(b.idempotencyKey)) {
    return bad("არასწორი მოთხოვნის იდენტიფიკატორი");
  }
  const idempotencyKey = b.idempotencyKey;

  const method = PAYMENT_METHODS.find((m) => m === b.paymentMethod);
  if (!method) return bad("გადახდის მეთოდი არასწორია");

  const customerInput = (b.customer ?? {}) as Record<string, unknown>;
  const name = str(customerInput.name, MAX_NAME);
  const phone = str(customerInput.phone, MAX_PHONE);
  const email = str(customerInput.email, MAX_EMAIL);
  const locale = isLocale(customerInput.locale) ? customerInput.locale : DEFAULT_LOCALE;

  if (!name) return bad("სახელი აუცილებელია");
  /*
    ⚠ წესი `lib/phone.ts`-შია და აქ არ მეორდება: ფორმა იმავე ფუნქციას
    იყენებს, ანუ ეკრანზე დაშვებული ნომერი სერვერზეც გაივლის. ორი ასლი
    ჩუმად დაშორდებოდა და შეუსაბამობა მხოლოდ მაშინ გამოჩნდებოდა, როცა
    ვიზიტორს ფორმა გაუვიდა და შეკვეთა უარყოფილი აღმოჩნდა.
  */
  if (!isValidGeorgianMobile(phone)) return bad("ტელეფონის ნომერი არასწორია");

  const deliveryInput = (b.delivery ?? {}) as Record<string, unknown>;
  const region = REGION_IDS.find((r) => r === deliveryInput.region);
  const city = str(deliveryInput.city, MAX_CITY);
  const address = str(deliveryInput.address, MAX_ADDRESS);
  const comment = str(deliveryInput.comment, MAX_COMMENT);

  /*
    ⚠ რეგიონი აქ სავალდებულოა, თუმცა ტიპში `RegionId | ""`-ია. ცარიელი
    მნიშვნელობა ჩამოსაშლელის საწყისი მდგომარეობაა და ბაზაში მხოლოდ
    დაზიანებული ჩანაწერიდან შეიძლება მოხვდეს — ახალი შეკვეთა მას ვერ
    შექმნის, თორემ რეგიონული ანალიტიკა თავიდანვე გაიფუჭებოდა.
  */
  if (!region) return bad("აირჩიეთ რეგიონი");
  if (!city) return bad("ქალაქი აუცილებელია");
  if (!address) return bad("მისამართი აუცილებელია");

  /*
    წესებზე დათანხმება სერვერზეც მოწმდება: ჩექბოქსი ბრაუზერშია, მოთხოვნა
    კი პირდაპირაც შეიძლება გაიგზავნოს. ვერსიას სერვერზე მოქმედი რედაქციიდან
    ვწერთ და არა კლიენტისგან — სხვაგვარად ჩანაწერი იმას დაადასტურებდა,
    რაც ბრაუზერმა თქვა.
  */
  if (b.termsAccepted !== true) return bad("წესებზე დათანხმება აუცილებელია");

  const { lines } = parseCartInput(b.lines);
  if (lines.length === 0) return bad("კალათა ცარიელია");

  const db = getAdminDb();
  const now = Date.now();

  /*
    ⚠ გამძლე ზღვარი — ვალიდაციის **შემდეგ** და შეკვეთის ტრანზაქციამდე.

    ზემოთ მყოფი მეხსიერების ზღვარი serverless-ზე სუსტია: ინსტანციები
    რამდენიმეა და ცივი გაშვება მრიცხველს ნულავს. ეს კი ინსტანციებს შორის
    საერთოა (`lib/rate-limit-store.ts`).

    რიგითობა განზრახია: არასწორი ფორმის მოთხოვნა ბაზამდე საერთოდ არ
    მიდის, ხოლო სწორი ფორმის — კვოტას ხარჯავს იმისდა მიუხედავად, შეკვეთა
    შეიქმნა თუ არა. სწორედ სწორი ფორმის მოთხოვნაა ძვირი.
  */
  try {
    const quota = await consumeQuota(db, "orders", ip, ORDER_WINDOW_MS, ORDER_MAX_PER_WINDOW, now);
    if (!quota.allowed) {
      return Response.json(
        { error: "ძალიან ბევრი მოთხოვნა. სცადეთ ცოტა ხანში." },
        {
          status: 429,
          headers: { "Retry-After": String(Math.ceil(quota.retryAfterMs / 1000)) },
        },
      );
    }
  } catch (err) {
    /*
      ⚠ ზღვრის შემოწმების ჩავარდნა შეკვეთას **არ** აჩერებს. Firestore-ის
      დროებითი შეფერხება ნიშნავდა, რომ მაღაზია ვერ ყიდის — ეს უფრო ცუდია,
      ვიდრე რამდენიმე ზედმეტად გატარებული მოთხოვნა. მეხსიერების ზღვარი
      ისედაც მოქმედებს.
    */
    console.error("[orders] ზღვრის შემოწმება ჩავარდა", err);
  }

  // ── გადახდის მეთოდი ჩართულია თუ არა ──

  let settings;
  try {
    settings = mapPaymentSettings(await db.collection("settings").doc("payments").get());
  } catch (err) {
    console.error("[orders] settings/payments ვერ წაიკითხა", err);
    return bad("შეკვეთა ვერ შეიქმნა", 500);
  }

  if (!settings.methods[method]) {
    return bad("ეს გადახდის მეთოდი ამჟამად მიუწვდომელია", 409);
  }

  // ── ტრანზაქცია ──
  try {
    const outcome = await createOrder(db, {
      idempotencyKey,
      lines,
      method,
      reservationHours: settings.stockReservationHours,
      now,
      customer: {
        name,
        /*
          ⚠ ნომერი ნორმალიზებული ინახება (`995555123456`) და არა ისე,
          როგორც აკრიფეს: სხვაგვარად ერთი და იგივე ადამიანი ორ ჩანაწერად
          გამოჩნდებოდა და პანელის ძებნაც ვერც ერთს ვერ იპოვიდა.
        */
        phone: toStoredPhone(phone),
        ...(email ? { email } : {}),
        locale,
        termsVersion: LEGAL_UPDATED_AT,
        termsAcceptedAt: now,
      },
      delivery: {
        region,
        city,
        address,
        ...(comment ? { comment } : {}),
      },
    });

    if (outcome.kind === "conflict") {
      return Response.json(
        { error: "კალათა შეიცვალა", validation: outcome.validation },
        { status: 409 },
      );
    }

    /*
      ⚠ გადახდა ტრანზაქციის **შემდეგ** იწყება და არა მის შიგნით.
      Firestore-ის ტრანზაქცია კონფლიქტისას სხეულს იმეორებს — ქსელური
      ზარი შიგნით იმას ნიშნავდა, რომ ბანკში ერთი კლიენტისთვის რამდენიმე
      საკრედიტო განაცხადი დაიბადებოდა.

      დუბლიკატზეც ვიძახებთ: `startPayment` არსებულ ბმულს დააბრუნებს ახალი
      განაცხადის შექმნის გარეშე.
    */
    const payment = await startPayment(
      db,
      outcome.orderId,
      (order) => pickProvider(order.payment.method, order.subtotal, settings),
      now,
      { feeRateFor: (id) => providerFeeRate(settings, id) },
    );

    if (outcome.kind === "created") {
      limiter.record(ip);

      /*
        ⚠ წერილები პასუხის **შემდეგ** იგზავნება (`after`). მყიდველი ბანკში
        გადამისამართებას ელოდება — ორი Resend-ის ზარი მას ორი წამით
        შეაყოვნებდა ყოველ შეკვეთაზე.

        ⚠ მხოლოდ ახალ შეკვეთაზე. დუბლიკატზე (ორჯერ დაწკაპუნება, ქსელის
        გამეორება) წერილი უკვე გაგზავნილია და მეორე ასლი მყიდველსაც და
        მენეჯერსაც დააბნევდა.

        ⚠ ჩავარდნა მხოლოდ ლოგში რჩება: შეკვეთა ბაზაშია და ფოსტის პრობლემამ
        მისი ბედი არ უნდა შეცვალოს.
      */
      after(async () => {
        try {
          const saved = await getOrderById(outcome.orderId);
          if (!saved) return;

          // მიმღები `settings/general`-იდან (§10.9), არა კოდიდან
          const site = await getSiteSettings().catch(() => null);
          const sent = await sendOrderEmails(saved, site?.email ?? "");

          if (!sent.manager.sent) {
            console.error("[orders] მენეჯერის წერილი არ გაიგზავნა:", sent.manager.reason);
          }
          if (sent.customer && !sent.customer.sent) {
            console.error("[orders] მყიდველის წერილი არ გაიგზავნა:", sent.customer.reason);
          }
        } catch (err) {
          console.error("[orders] წერილების გაგზავნა ჩავარდა", err);
        }
      });
    }

    return Response.json(
      {
        orderId: outcome.orderId,
        orderNumber: outcome.orderNumber,
        publicToken: outcome.publicToken,
        ...(outcome.kind === "duplicate" ? { duplicate: true } : {}),
        redirectUrl: payment.kind === "redirect" ? payment.redirectUrl : null,
        /*
          ⚠ შეკვეთა შექმნილია მაშინაც, როცა გადახდა ვერ დაიწყო. კლიენტს
          უნდა ვუთხრათ, რომ შეკვეთა მიღებულია და ოპერატორი დაუკავშირდება —
          და არა ის, რომ „ჩავარდა". თორემ ის ხელახლა შეუკვეთავს.
        */
        ...(payment.kind === "failed" ? { paymentError: payment.message } : {}),
        ...(payment.kind === "unavailable" ? { paymentUnavailable: payment.reason } : {}),
      },
      { status: outcome.kind === "duplicate" ? 200 : 201 },
    );
  } catch (err) {
    console.error("[orders] შეკვეთა ვერ ჩაიწერა", err);
    return bad("შეკვეთა ვერ შეიქმნა", 500);
  }
}
