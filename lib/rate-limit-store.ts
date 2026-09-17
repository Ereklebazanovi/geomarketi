import { createHash } from "node:crypto";
import { Timestamp, type Firestore } from "firebase-admin/firestore";

/**
 * გამძლე rate limit — Firestore-ზე.
 *
 * ⚠ რატომ არ ჰყოფნის `lib/rate-limit.ts`: ის მეხსიერებაშია და serverless-ზე
 * ინსტანციები რამდენიმეა. ათი პარალელური ინსტანცია ათჯერ მეტ მოთხოვნას
 * უშვებს, ცივი გაშვება კი მრიცხველს ნულავს. ღილაკის ორჯერ დაწკაპუნებას ეს
 * აკავებს, მიზანმიმართულ ბოროტად გამოყენებას — არა.
 *
 * ⚠ ორივე ფენა რჩება და ეს განზრახია: მეხსიერების ზღვარი უფასო პირველი
 * კარიბჭეა და აშკარა ნაგავს ბაზამდე არ უშვებს; Firestore-ის ზღვარი კი
 * ინსტანციებს შორის საერთოა და ფულის გზას იცავს.
 *
 * ⚠ გასაღები **ჰეშირებულია**. ეს არ არის მხოლოდ დოკუმენტის სახელის
 * უსაფრთხოება: ასე ბაზაში ვიზიტორების IP მისამართები საერთოდ არ ინახება.
 *
 * ⚠ `db` პარამეტრია, რომ ტესტმა ემულატორი გადასცეს. `server-only` აქ არ
 * არის — Node-ში ის შეცდომას აგდებს.
 */

const COLLECTION = "rateLimits";

export type QuotaResult = {
  allowed: boolean;
  /** რამდენი მოთხოვნა დაფიქსირდა ფანჯარაში (დათვლა ამ ცდის ჩათვლით) */
  used: number;
  max: number;
  /** რამდენ ხანში თავისუფლდება ერთი ადგილი; `0`, თუ ზღვარი არ ამოწურულა */
  retryAfterMs: number;
};

function docId(bucket: string, key: string): string {
  const hash = createHash("sha256").update(key, "utf8").digest("hex").slice(0, 32);
  return `${bucket}_${hash}`;
}

/**
 * ერთი ცდის ჩათვლა.
 *
 * ⚠ შემოწმებაც და ჩაწერაც ერთ ტრანზაქციაშია. ორად გაყოფა (ჯერ წაკითხვა,
 * მერე ჩაწერა) რბოლას ქმნიდა: ორი პარალელური მოთხოვნა ერთსა და იმავე
 * თავისუფალ ადგილს დაინახავდა და ორივე გაივლიდა.
 *
 * ⚠ ზღვრის მიღწევისას **არაფერს ვწერთ**. ასე შეტევა ჩვენსავე ჩაწერებს არ
 * ამრავლებს — უარყოფა ერთ წაკითხვად ჯდება.
 */
export async function consumeQuota(
  db: Firestore,
  bucket: string,
  key: string,
  windowMs: number,
  max: number,
  now: number = Date.now(),
): Promise<QuotaResult> {
  const ref = db.collection(COLLECTION).doc(docId(bucket, key));

  return db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    const stored = snap.exists ? snap.data()?.hits : null;

    const hits: number[] = Array.isArray(stored)
      ? stored.filter((at): at is number => typeof at === "number" && now - at < windowMs)
      : [];

    if (hits.length >= max) {
      const oldest = Math.min(...hits);
      return {
        allowed: false,
        used: hits.length,
        max,
        retryAfterMs: Math.max(0, oldest + windowMs - now),
      };
    }

    hits.push(now);

    t.set(ref, {
      hits,
      /*
        ⚠ `expiresAt` Firestore-ის TTL პოლიტიკისთვისაა (Console → Firestore →
        TTL, ველი `expiresAt`). მისი ჩართვის გარეშე ეს დოკუმენტები
        დაგროვდება — თითოეული პატარაა, მაგრამ უსასრულოდ.
      */
      expiresAt: Timestamp.fromMillis(now + windowMs * 2),
      updatedAt: Timestamp.fromMillis(now),
    });

    return { allowed: true, used: hits.length, max, retryAfterMs: 0 };
  });
}
