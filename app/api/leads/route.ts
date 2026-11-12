import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { isLocale } from "@/lib/i18n";
import { isValidGeorgianMobile, toStoredPhone } from "@/lib/phone";
import { sendLeadEmail } from "@/lib/lead-email";
import { getSiteSettings } from "@/lib/server-data";
import { LEGAL_UPDATED_AT } from "@/content/legal";
import { DEFAULT_LOCALE } from "@/types";

/**
 * „მოითხოვე შეთავაზება“ ფორმის მიღება.
 *
 * შეთავაზების §2: მოთხოვნა ორ ადგილას მიდის — მართვის პანელში და კლიენტის
 * ელფოსტაზე. ამიტომ ჩაწერა კლიენტის SDK-იდან აქ გადმოვიდა: ერთი ნაკადი
 * ვალიდაციით, ჩაწერითა და შეტყობინებით.
 *
 * ⚠ Firestore-ის წესებში `leads` კოლექციაზე ანონიმური `create` დახურულია.
 * თუ ვინმე ისევ პირდაპირ ჩაწერას სცადავს, ლიდი პანელში მოხვდებოდა ფოსტის
 * გარეშე — სწორედ ის მდგომარეობა, რომელსაც ეს route ასწორებს.
 */

const MAX_NAME = 100;
const MAX_PHONE = 30;
const MAX_TITLE = 200;
const MAX_ID = 200;

/*
  მარტივი rate limit მეხსიერებაში.

  ⚠ შეზღუდვა: serverless-ზე ინსტანციები რამდენიმეა და მეხსიერება საერთო არ
  არის, ანუ ეს არ არის მკაცრი ზღვარი. დანიშნულებაც სხვაა — ერთი ბრაუზერიდან
  ფორმის განმეორებით დაწკაპუნებამ ათი წერილი რომ არ გამოიწვიოს. სერიოზული
  დაცვა ეტაპი II-ის საკითხია (captcha ან გარე rate limit).
*/
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

/**
 * ⚠ შემოწმება და ჩათვლა განზრახ ორი ფუნქციაა: კვოტას მხოლოდ რეალურად
 * ჩაწერილი ლიდი ხარჯავს. თუ ვალიდაციაში ჩავარდნილსაც ვთვლიდით, ნომრის
 * ორჯერ არასწორად აკრეფის შემდეგ სწორი გაგზავნა დაიბლოკებოდა.
 */
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((at) => now - at < WINDOW_MS);
  if (recent.length === 0) hits.delete(ip);
  else hits.set(ip, recent);
  return recent.length >= MAX_PER_WINDOW;
}

function recordHit(ip: string): void {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((at) => now - at < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);

  // Map უსასრულოდ რომ არ გაიზარდოს — მოძველებულ ჩანაწერებს ვასუფთავებთ
  if (hits.size > 500) {
    for (const [key, times] of hits) {
      if (times.every((at) => now - at >= WINDOW_MS)) hits.delete(key);
    }
  }
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** სტრიქონი მოცემულ ზღვრამდე; არა-სტრიქონზე ცარიელი. */
function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (rateLimited(ip)) {
    return Response.json({ error: "ძალიან ბევრი მოთხოვნა. სცადეთ ცოტა ხანში." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ error: "არასწორი მოთხოვნა" }, { status: 400 });
  }

  const name = str(body.name, MAX_NAME);
  const phone = str(body.phone, MAX_PHONE);
  const productId = str(body.productId, MAX_ID);
  const productTitle = str(body.productTitle, MAX_TITLE);
  const locale = isLocale(body.locale) ? body.locale : DEFAULT_LOCALE;

  if (!name) {
    return Response.json({ error: "სახელი აუცილებელია" }, { status: 400 });
  }
  /*
    ⚠ იგივე წესი, რაც შეკვეთას აქვს (`lib/phone.ts`). ადრე აქ თავისი ასლი
    იდო („მინიმუმ 9 ციფრი") და ნებისმიერ ცხრანიშნა რიცხვს უშვებდა — ანუ
    ლიდი შეიძლებოდა დაურეკავი ნომრით შემოსულიყო და ეს მხოლოდ მაშინ
    გამოჩენილიყო, როცა ოპერატორი დარეკავდა.
  */
  if (!isValidGeorgianMobile(phone)) {
    return Response.json({ error: "ტელეფონის ნომერი არასწორია" }, { status: 400 });
  }

  /*
    წესებზე დათანხმება სერვერზეც მოწმდება: ჩექბოქსი ბრაუზერშია, მოთხოვნა
    კი პირდაპირაც შეიძლება გაიგზავნოს.
  */
  if (body.termsAccepted !== true) {
    return Response.json({ error: "წესებზე დათანხმება აუცილებელია" }, { status: 400 });
  }

  /*
    ვერსია კლიენტისგან არ მოგვაქვს, არამედ სერვერზე მოქმედი რედაქციიდან.
    სხვაგვარად ჩანაწერი იმას დაადასტურებდა, რაც ბრაუზერმა თქვა.
  */
  const lead = {
    name,
    // ერთი ფორმა ბაზაში — იხ. `toStoredPhone`
    phone: toStoredPhone(phone),
    productId,
    productTitle,
    status: "new" as const,
    termsVersion: LEGAL_UPDATED_AT,
  };

  try {
    await getAdminDb()
      .collection("leads")
      .add({
        ...lead,
        createdAt: FieldValue.serverTimestamp(),
        termsAcceptedAt: FieldValue.serverTimestamp(),
      });
  } catch (err) {
    console.error("[leads] ჩაწერა ჩავარდა", err);
    return Response.json({ error: "მოთხოვნა ვერ შეინახა" }, { status: 500 });
  }

  recordHit(ip);

  /*
    ფოსტა ჩაწერის შემდეგ. თუ გაგზავნა ჩავარდა, ვიზიტორს მაინც წარმატებას
    ვუბრუნებთ — ლიდი უკვე პანელშია და მისთვის ხელახლა გაგზავნა მხოლოდ
    დუბლიკატს შექმნიდა. ჩავარდნა ლოგში რჩება.
  */
  const settings = await getSiteSettings().catch(() => null);
  const result = await sendLeadEmail(
    { name, phone, productId, productTitle, locale },
    settings?.email ?? "",
  );

  if (!result.sent) {
    console.error("[leads] ელფოსტა არ გაიგზავნა:", result.reason);
  }

  return Response.json({ ok: true, emailed: result.sent });
}
