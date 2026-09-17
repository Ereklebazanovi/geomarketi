import "server-only";

/**
 * მარტივი rate limit მეხსიერებაში.
 *
 * ⚠ შეზღუდვა, რომელიც უნდა გვახსოვდეს: serverless-ზე ინსტანციები
 * რამდენიმეა და მეხსიერება საერთო არ არის, ანუ ეს **არ არის მკაცრი
 * ზღვარი**. დანიშნულებაც სხვაა — ერთი ბრაუზერიდან ღილაკზე განმეორებითმა
 * დაწკაპუნებამ ათი ერთნაირი მოთხოვნა რომ არ გამოიწვიოს.
 *
 * ფულის endpoint-ებს (`/api/orders`) ეს არ ჰყოფნით: იქ Firestore-ზე
 * დაფუძნებული მრიცხველი დაგვჭირდება, იხ. docs/stage-2-roadmap.md → ფაზა 7.
 *
 * ⚠ შემოწმება და ჩათვლა განზრახ ორი ფუნქციაა: კვოტას მხოლოდ რეალურად
 * შესრულებული მოქმედება ხარჯავს. თუ ვალიდაციაში ჩავარდნილსაც ვთვლიდით,
 * მონაცემების ორჯერ არასწორად შევსების შემდეგ სწორი მცდელობა
 * დაიბლოკებოდა.
 */

type Bucket = { windowMs: number; max: number; hits: Map<string, number[]> };

const buckets = new Map<string, Bucket>();

/** სახელით გამოყოფილი კვოტა — ერთი გზის ლიმიტი მეორეს არ ხარჯავს. */
function bucket(name: string, windowMs: number, max: number): Bucket {
  const existing = buckets.get(name);
  if (existing) return existing;

  const created: Bucket = { windowMs, max, hits: new Map() };
  buckets.set(name, created);
  return created;
}

function recent(b: Bucket, key: string, now: number): number[] {
  return (b.hits.get(key) ?? []).filter((at) => now - at < b.windowMs);
}

export type RateLimit = {
  /** ზღვარს მიაღწია თუ არა — ჩათვლის გარეშე */
  limited: (key: string) => boolean;
  /** წარმატებული მოქმედების ჩათვლა */
  record: (key: string) => void;
};

export function rateLimiter(name: string, windowMs: number, max: number): RateLimit {
  const b = bucket(name, windowMs, max);

  return {
    limited(key) {
      const now = Date.now();
      const hits = recent(b, key, now);
      if (hits.length === 0) b.hits.delete(key);
      else b.hits.set(key, hits);
      return hits.length >= b.max;
    },

    record(key) {
      const now = Date.now();
      const hits = recent(b, key, now);
      hits.push(now);
      b.hits.set(key, hits);

      // Map უსასრულოდ რომ არ გაიზარდოს — მოძველებულს ვასუფთავებთ
      if (b.hits.size > 500) {
        for (const [k, times] of b.hits) {
          if (times.every((at) => now - at >= b.windowMs)) b.hits.delete(k);
        }
      }
    },
  };
}

/**
 * მომთხოვნის იდენტიფიკატორი.
 *
 * ⚠ `x-forwarded-for` რამდენიმე მისამართს შეიცავს (კლიენტი, პროქსიები);
 * პირველი კლიენტისაა.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}
