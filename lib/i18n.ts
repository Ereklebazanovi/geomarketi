/*
  ⚠ იმპორტი შედარებითი გზითაა და არა `@/types`-ით — ზუსტად იმავე მიზეზით,
  რითაც `content/legal.ts` კითხულობს `./delivery-facts.ts`-ს: ამ ფაილს
  ტესტები და `scripts/*.mts` პირდაპირ Node-ით უშვებენ, Node კი `@/`
  მინიშნებას ვერ ხსნის. Next-ისთვის ორივე ვარიანტი ერთნაირია.
*/
import { DEFAULT_LOCALE, LOCALES, type Locale, type LocalizedString } from "../types/index.ts";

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
 * მთავრული (U+1C90…U+1CBF) → მხედრული, მხოლოდ სათაურის ფონტისთვის.
 *
 * ⚠ რატომ არსებობს: `--font-display` (BPG Nino Mtavruli) მხედრულ კოდებს
 * მთავრულის ფორმით ხატავს, მაგრამ მთავრულის უნიკოდის ბლოკი მას საერთოდ
 * არ აქვს. ფაუნდერი ტექსტს მომწოდებლის საიტიდან იღებს, სადაც დასახელება
 * ხშირად მთავრულითაა („ᲛᲐᲪᲘᲕᲐᲠᲘ SKYTECH…"), და ეს ასოები Noto Sans
 * Georgian-ზე ვარდებოდა: ერთ სათაურში ორი სხვადასხვა, სხვადასხვა სისქის
 * ფონტი ჩანდა.
 *
 * გაზომვა (Chrome DevTools Protocol, `CSS.getPlatformFontsForNode`):
 * პროდუქტის h1-ში 17 გლიფი Noto-დან იხატებოდა და 53 BPG-დან.
 *
 * ⚠ მონაცემი არ იცვლება — ეს მხოლოდ გამოტანაა, ზუსტად ისე, როგორც
 * `lib/spec-sheet.ts`. ვიზუალი იგივე რჩება: სათაურის ფონტი მხედრულს
 * ისედაც მთავრულად ხატავს. მეტამონაცემები, ძებნა და JSON-LD ნედლ
 * ტექსტს იყენებს.
 */
export function displayCase(text: string): string {
  return text.replace(/[Ა-Ჿ]+/g, (part) => part.toLowerCase());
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
 * გამყოფები ხელით და არა `Intl`-იდან.
 *
 * ⚠ 2026-09-06: `Intl.NumberFormat("ka-GE")` სერვერზე და ბრაუზერში სხვადასხვა
 * პასუხს აძლევდა — Node-ის ICU „1 485"-ს ხატავდა, Chrome-ის კი „1,485"-ს.
 * ფასი client component-შია, ანუ ორივეგან იხატება: შედეგი hydration-ის
 * შეცდომაა და React მთელ ხეს ხელახლა ხატავს (ფასი ჩატვირთვისას ხტება).
 * ეს ხარვეზი მაშინ გამოჩნდა, როცა ბაზაში ნამდვილი ფასები დაემატა.
 *
 * ამიტომ ფორმატი ცხრილიდან მოდის: ერთი და იგივე შედეგი ყველგან.
 */
const PRICE_FORMAT: Record<Locale, { group: string; decimal: string }> = {
  // U+00A0 — არაწყვეტადი ჰარი: ფასი ხაზზე არ უნდა გაიხლიჩოს
  ka: { group: " ", decimal: "," },
  ru: { group: " ", decimal: "," },
  en: { group: ",", decimal: "." },
};

/**
 * ფასი: 1299 → "1 299 ₾"
 *
 * ჯგუფი ოთხნიშნა რიცხვშიც ჩნდება. `Intl` ka-GE-ზე „1299"-ს ხატავდა და
 * „12 990"-ს, ანუ ბადეზე ფასები არათანმიმდევრული ჩანდა — ტექნიკის ფასების
 * უმეტესობა კი სწორედ ოთხნიშნაა.
 */
export function formatPrice(price: number, locale: Locale = DEFAULT_LOCALE): string {
  const { group, decimal } = PRICE_FORMAT[locale] ?? PRICE_FORMAT[DEFAULT_LOCALE];

  const rounded = Math.round(Math.abs(price) * 100) / 100;
  const [whole, fraction = ""] = rounded.toFixed(2).split(".");

  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const trimmed = fraction.replace(/0+$/, "");
  const sign = price < 0 ? "-" : "";

  return `${sign}${grouped}${trimmed ? decimal + trimmed : ""} ₾`;
}
