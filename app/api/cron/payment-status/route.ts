import { timingSafeEqual } from "node:crypto";
import { getAdminDb } from "@/lib/firebase-admin";
import { providerForPayment } from "@/lib/payments/registry";
import { runPaymentPoll } from "@/lib/poll-payment";

/**
 * გადახდის სტატუსების ავტომატური შემოწმება.
 *
 * ⚠ ეს გზა იმიტომ არსებობს, რომ **კრედოს webhook არ აქვს**. ბანკი არაფერს
 * გვატყობინებს: შეკვეთის ბედი მხოლოდ იმით ირკვევა, რომ ჩვენ ვკითხულობთ.
 * თუ ეს cron გაჩერდა, დამტკიცებული განვადებები პანელში სამუდამოდ
 * „მიმდინარედ" დარჩება და საქონელი არავის გაეგზავნება.
 *
 * ⚠ ორი სამუშაო ერთ გაშვებაში: ჯერ ვადაგასული რეზერვები თავისუფლდება
 * (კლიენტმა ბმული არ გახსნა), მერე რიგში მდგარი შეკვეთები მოწმდება.
 *
 * ⚠ ორივეს მკაცრი ლიმიტი აქვს (`POLL_BATCH`). ამ პროექტში Firestore-ის
 * დღიური კვოტა ერთხელ უკვე ამოიწურა და საიტი ვერ განთავსდა
 * (docs/status.md) — ავტომატური, ყოველ 30 წუთში გაშვებული სამუშაო
 * ზუსტად ის ადგილია, სადაც ლიმიტის გარეშე ეს გამეორდებოდა.
 *
 * განრიგი `vercel.json`-შია.
 */

/**
 * ⚠ შედარება მუდმივ დროში. საიდუმლოს სიგრძის გაჟონვა პრაქტიკულად უსაფრთხოა,
 * მაგრამ `timingSafeEqual` ტოლ სიგრძეს ითხოვს — ამიტომ სიგრძე ჯერ ცალკე
 * მოწმდება და შემდეგ შიგთავსი.
 */
function secretMatches(header: string | null, secret: string): boolean {
  if (!header?.startsWith("Bearer ")) return false;

  const provided = Buffer.from(header.slice(7).trim(), "utf8");
  const expected = Buffer.from(secret, "utf8");

  if (provided.length !== expected.length) return false;
  return timingSafeEqual(provided, expected);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();

  /*
    ⚠ გასაღების არარსებობა **ღია გზას არ ნიშნავს**. საპირისპირო ქცევა
    („გასაღები არ არის, ესე იგი ყველას ვუშვებთ") ნებისმიერს მისცემდა
    ბანკთან ზარების გამოწვევის საშუალებას.
  */
  if (!secret) {
    console.error("[cron] CRON_SECRET არ არის მითითებული");
    return Response.json({ error: "cron არ არის კონფიგურირებული" }, { status: 503 });
  }

  if (!secretMatches(request.headers.get("authorization"), secret)) {
    return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });
  }

  const db = getAdminDb();

  try {
    /*
      ⚠ პროვაიდერი შეკვეთიდან და არა `settings/payments`-ის ლიმიტებიდან
      (`providerForPayment`). ლიმიტის დაბრუნება ან კრედოს დროებით გამორთვა
      უკვე ბანკში მყოფ შეკვეთებს შემოწმებას არ უნდა უჩერებდეს.
    */
    const summary = await runPaymentPoll(db, (order) => providerForPayment(order.payment));

    console.log("[cron] გადახდების შემოწმება", summary);
    return Response.json(summary);
  } catch (err) {
    console.error("[cron] შემოწმება ჩავარდა", err);
    return Response.json({ error: "შემოწმება ვერ შესრულდა" }, { status: 500 });
  }
}
