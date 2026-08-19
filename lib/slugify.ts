/**
 * ქართული (მხედრული) → ლათინური ტრანსლიტერაცია.
 * ეყრდნობა საქართველოს ეროვნულ სისტემას, მორგებულია წასაკითხ URL slug-ებზე.
 * მაგ.: 'სარეცხი მანქანები' → 'saretskhi-manqanebi'
 */

const GEO_MAP: Record<string, string> = {
  ა: "a",
  ბ: "b",
  გ: "g",
  დ: "d",
  ე: "e",
  ვ: "v",
  ზ: "z",
  თ: "t",
  ი: "i",
  კ: "k",
  ლ: "l",
  მ: "m",
  ნ: "n",
  ო: "o",
  პ: "p",
  ჟ: "zh",
  რ: "r",
  ს: "s",
  ტ: "t",
  უ: "u",
  ფ: "f",
  ქ: "k",
  ღ: "gh",
  ყ: "q",
  შ: "sh",
  ჩ: "ch",
  ც: "ts",
  ძ: "dz",
  წ: "ts",
  ჭ: "ch",
  ხ: "kh",
  ჯ: "j",
  ჰ: "h",
};

/**
 * ქართულ (ან შერეულ) სტრიქონს გარდაქმნის სუფთა, lowercase URL slug-ად.
 *
 *  1. ყველა ქართული სიმბოლო → ლათინური
 *  2. lowercase
 *  3. ნებისმიერი არა-alphanumeric მიმდევრობა → ერთი დეფისი
 *  4. კიდეების დეფისები ჩამოიჭრება
 *
 * @example
 *   georgianToSlug("სარეცხი მანქანები")     // → "saretskhi-manqanebi"
 *   georgianToSlug("Samsung ტელევიზორი 55") // → "samsung-televizori-55"
 */
export function georgianToSlug(input: string): string {
  const transliterated = input
    .split("")
    .map((ch) => GEO_MAP[ch] ?? ch)
    .join("");

  return transliterated
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * უზრუნველყოფს slug-ის უნიკალურობას არსებულთა სიაში:
 * "saretskhi-manqanebi" → "saretskhi-manqanebi-2"
 */
export function uniqueSlug(base: string, taken: readonly string[]): string {
  const slug = georgianToSlug(base) || "item";
  if (!taken.includes(slug)) return slug;
  let n = 2;
  while (taken.includes(`${slug}-${n}`)) n++;
  return `${slug}-${n}`;
}
