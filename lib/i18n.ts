import { DEFAULT_LOCALE, LOCALES, type Locale, type LocalizedString } from "@/types";

export { DEFAULT_LOCALE, LOCALES };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * LocalizedString → ჩვეულებრივი სტრიქონი.
 * თუ მოთხოვნილი ლოკალი ცარიელია, ჯერ ka-ზე, მერე en-ზე ვვარდებით.
 */
export function t(field: LocalizedString | undefined, locale: Locale = DEFAULT_LOCALE): string {
  if (!field) return "";
  return field[locale] || field.ka || field.en || "";
}

/**
 * Firestore-ის ნედლი მნიშვნელობა → LocalizedString.
 * უმკლავდება ჩანაწერებს, სადაც ველი ჯერ კიდევ უბრალო სტრიქონია
 * (ასეთი ქართულ მნიშვნელობად ითვლება).
 */
export function toLocalizedString(val: unknown): LocalizedString {
  if (typeof val === "string") return { ka: val, en: "", ru: "" };
  if (val && typeof val === "object") {
    const obj = val as Record<string, unknown>;
    return {
      ka: typeof obj.ka === "string" ? obj.ka : "",
      en: typeof obj.en === "string" ? obj.en : "",
      ru: typeof obj.ru === "string" ? obj.ru : "",
    };
  }
  return { ka: "", en: "", ru: "" };
}

/** LocalizedString ცალკეული მნიშვნელობებიდან — ადმინის ჩაწერისას. */
export function localizedFrom(ka: string, en = "", ru = ""): LocalizedString {
  return { ka, en, ru };
}

/**
 * Meta description-ისთვის: ჭრის ~max სიმბოლომდე, მაგრამ სიტყვის შუაში არა.
 * §10.8 — ძველ პროექტში `slice(0, 120)` სიტყვებს ჭრიდა შუაზე.
 */
export function truncateForMeta(text: string, max = 155): string {
  const clean = text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/**
 * ფასი: 1299 → "1 299 ₾"
 *
 * useGrouping: "always" საჭიროა, რადგან ka-GE ნაგულისხმევად ოთხნიშნა რიცხვს
 * არ ჰყოფს ("1299"), ხუთნიშნას კი ჰყოფს ("12 990") — ბადეზე ეს არათანმიმდევრულად
 * გამოიყურებოდა, ტექნიკის ფასების უმეტესობა კი სწორედ ოთხნიშნაა.
 */
export function formatPrice(price: number, locale: Locale = DEFAULT_LOCALE): string {
  const localeTag = locale === "ka" ? "ka-GE" : locale === "ru" ? "ru-RU" : "en-US";
  const formatted = new Intl.NumberFormat(localeTag, {
    useGrouping: "always",
    maximumFractionDigits: 2,
  }).format(price);
  return `${formatted} ₾`;
}
