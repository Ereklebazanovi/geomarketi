/**
 * თბილისის კალენდარული დღე — ექსპორტისა და ანალიტიკის საერთო საფუძველი.
 *
 * ⚠ სერვერი (Vercel) UTC-ზეა. სარტყლის გარეშე 02:00-ზე გაფორმებული შეკვეთა
 * წინა დღეზე ჩაიწერებოდა — ექსპორტშიც და ანალიტიკის გრაფიკზეც. ორი
 * ცალკე იმპლემენტაცია ერთ დღეს შეიძლება სხვადასხვაგვარად გაჭრიდა, და
 * Excel-ის ჯამი პანელის ციფრს არ დაემთხვეოდა.
 *
 * ⚠ ფაილი სუფთაა, `node --test` პირდაპირ ტვირთავს.
 */

/** Georgia UTC+4-ზეა, ზაფხულის დროის გარეშე (2005 წლიდან). */
export const TBILISI_OFFSET_MS = 4 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** `2026-09-01` → თბილისის შუაღამე epoch ms-ში; არავალიდურზე `null`. */
export function parseTbilisiDay(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);

  /*
    ⚠ `Date.UTC` არარსებულ თარიღს ჩუმად გადაწევს (`2026-02-30` → 2 მარტი).
    შედეგი სხვა პერიოდი იქნებოდა, ვიდრე მენეჯერმა აირჩია.
  */
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return utc - TBILISI_OFFSET_MS;
}

/** epoch ms → `YYYY-MM-DD`, თბილისის დღე */
export function tbilisiDayKey(ms: number): string {
  return new Date(ms + TBILISI_OFFSET_MS).toISOString().slice(0, 10);
}

export type DayRange = {
  /** `YYYY-MM-DD`, თბილისის დროით */
  from: string;
  to: string;
  /** პირველი დღის თბილისური შუაღამე, epoch ms */
  start: number;
  /** ბოლო დღის **მომდევნო** შუაღამე — `createdAt < end` */
  end: number;
};

/** `from`–`to`, ორივე დღე ჩათვლით. */
export function resolveDayRange(
  fromRaw: string,
  toRaw: string,
  maxDays: number,
): { ok: true; range: DayRange } | { ok: false; error: string } {
  const start = parseTbilisiDay(fromRaw);
  const last = parseTbilisiDay(toRaw);

  if (start === null || last === null) {
    return { ok: false, error: "თარიღი არასწორია (მოსალოდნელია YYYY-MM-DD)" };
  }
  if (last < start) {
    return { ok: false, error: "საწყისი თარიღი საბოლოოზე გვიანაა" };
  }

  const end = last + DAY_MS;
  if ((end - start) / DAY_MS > maxDays) {
    return { ok: false, error: `პერიოდი ${maxDays} დღეს არ უნდა აღემატებოდეს` };
  }

  return { ok: true, range: { from: fromRaw.trim(), to: toRaw.trim(), start, end } };
}

/**
 * `YYYY-MM-DD` წლებით გადაწეული.
 *
 * ⚠ 29 თებერვალი არანაკიან წელში 28-ზე ჩამოდის და **არ** გადადის 1 მარტზე:
 * „შარშან იმავე პერიოდთან" შედარება თებერვლის ბოლოს უნდა მთავრდებოდეს
 * და არა მარტის დასაწყისში.
 */
export function shiftDayKeyByYears(key: string, years: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const year = y + years;
  const lastDay = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${year}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
