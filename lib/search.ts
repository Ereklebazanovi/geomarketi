/**
 * ძებნის ნორმალიზაცია, ტრანსლიტერაცია და სინონიმები.
 *
 * ⚠ რატომ არსებობს: ძებნა ქვესტრიქონის დამთხვევაზე იყო აგებული, ანუ
 * ვიზიტორმა ზუსტად ის სიტყვა უნდა აეკრიფა, რაც დასახელებაშია. რეალურად კი:
 *
 *   - ერთი წერს "samsung", მეორე "სამსუნგი" — დასახელებაში ლათინურია
 *   - "მაცივარი" ინგლისურ დასახელებაში არ არის, იქ "fridge" ეწერება
 *   - "ნოუთბუქი" და "ლეპტოპი" ერთი და იგივეა, კატალოგში კი არც ერთი
 *
 * გამოსავალი: მოთხოვნის სიტყვას ვშლით ვარიანტებად (თვითონ, ტრანსლიტერაცია,
 * სინონიმები) და საკმარისია ერთი მათგანი მოიძებნოს. პროდუქტი შედეგშია, თუ
 * მოთხოვნის ყოველი სიტყვა ასე დაკმაყოფილდა.
 *
 * ⚠ ეს არ არის შეცდომების ტოლერანტობა: "კონდიციანერი" ისევ ვერაფერს
 * იპოვის. ის ცალკე და უფრო ძვირი საკითხია.
 */

/** ქართული ასოები ლათინურად — ზუსტად ისე, როგორც `lib/slugify.ts`-ში. */
const KA_TO_LAT: Record<string, string> = {
  ა: "a", ბ: "b", გ: "g", დ: "d", ე: "e", ვ: "v", ზ: "z", თ: "t",
  ი: "i", კ: "k", ლ: "l", მ: "m", ნ: "n", ო: "o", პ: "p", ჟ: "zh",
  რ: "r", ს: "s", ტ: "t", უ: "u", ფ: "f", ქ: "k", ღ: "gh", ყ: "q",
  შ: "sh", ჩ: "ch", ც: "ts", ძ: "dz", წ: "ts", ჭ: "ch", ხ: "kh",
  ჯ: "j", ჰ: "h",
};

/** სიტყვა ლათინურად. არა-ქართული სიმბოლო უცვლელად რჩება. */
export function transliterate(value: string): string {
  let out = "";
  for (const ch of value) out += KA_TO_LAT[ch] ?? ch;
  return out;
}

export function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[«»"'`.,;:!?()[\]/\\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/*
  სინონიმების ჯგუფები.

  ერთ ჯგუფში ერთი და იმავე საგნის სახელებია სამივე ენაზე პლუს ხშირი
  ხალხური ვარიანტები. თუ მოთხოვნის სიტყვა ჯგუფის რომელიმე წევრს ემთხვევა,
  ძებნა მთელ ჯგუფს იყენებს.

  ⚠ სია განზრახ მოკლეა და კატალოგის რეალურ შიგთავსზეა მორგებული. ზოგადი
  ლექსიკონი აქ ცრუ დამთხვევებს გამოიღებდა.
*/
const SYNONYM_GROUPS: string[][] = [
  ["ტელეფონი", "მობილური", "სმარტფონი", "phone", "mobile", "smartphone", "телефон", "смартфон"],
  ["მაცივარი", "fridge", "refrigerator", "холодильник"],
  ["საყინულე", "freezer", "морозильник"],
  ["სარეცხი", "სარეცხი მანქანა", "washing", "washer", "стиральная"],
  ["ჭურჭლის სარეცხი", "dishwasher", "посудомоечная"],
  ["ტელევიზორი", "tv", "телевизор"],
  ["კონდიციონერი", "გაგრილება", "გამაგრილებელი", "conditioner", "кондиционер"],
  ["მტვერსასრუტი", "vacuum", "пылесос"],
  // ლეპტოპი კომპიუტერის სახეობაა — ერთ ჯგუფში, თორემ "ლეპტოპი" კატეგორიას
  // "კომპიუტერები" ვერ იპოვიდა
  ["ლეპტოპი", "ნოუთბუქი", "laptop", "notebook", "ноутбук", "კომპიუტერი", "computer", "компьютер"],
  ["მიკროტალღური", "microwave", "микроволновка", "свч"],
  ["ღუმელი", "oven", "духовка"],
  // ბრუნვის ფორმაც შედის: კატალოგში "ყავის აპარატი" წერია, ვიზიტორი კი
  // "ყავას" წერს, ფუძეზე დაყვანა კი ასეთ მოკლე სიტყვას არ ეხება
  ["ყავის აპარატი", "ყავა", "ყავის", "coffee", "кофе", "кофеварка"],
  ["უთო", "iron", "утюг"],
  ["საშრობი", "dryer", "сушка"],
  ["მონიტორი", "monitor", "монитор"],
  ["პრინტერი", "printer", "принтер"],
  ["დინამიკი", "სპიკერი", "speaker", "колонка"],
  ["გენერატორი", "generator", "генератор"],
  ["ტრაქტორი", "tractor", "трактор"],
  ["აუზი", "pool", "бассейн"],
  ["დივანი", "sofa", "диван"],
  ["ეტლი", "stroller", "коляска"],
  // ბრენდები, რომლებსაც ქართულადაც წერენ
  ["სამსუნგი", "samsung"],
  ["ეფლი", "აიფონი", "apple", "iphone"],
  ["შაომი", "ქსიაომი", "xiaomi"],
  ["ბოში", "bosch"],
  ["ბეკო", "beko"],
  ["ფილიპსი", "philips"],
  ["სონი", "sony"],
  ["ელჯი", "lg"],
];

/** სიტყვა → იმავე ჯგუფის ყველა სიტყვა. ერთხელ იგება მოდულის ჩატვირთვისას. */
const SYNONYM_INDEX = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  const normalized = group.map(normalize);
  for (const word of normalized) {
    const existing = SYNONYM_INDEX.get(word) ?? [];
    SYNONYM_INDEX.set(word, [...new Set([...existing, ...normalized])]);
  }
}

/*
  ── ფუძეზე დაყვანა ──

  ⚠ ქართულში დაბოლოება იცვლება და ქვესტრიქონის ძებნა ამას ვერ იტანს:
  "ტელევიზორი" არ არის "ტელევიზორების" ქვესტრიქონი, რადგან ბოლო ასო სხვაა.
  ვიზიტორი მხოლობითში წერს, კატეგორია კი მრავლობითშია — და ძებნა ცარიელს
  აბრუნებდა.

  სრული მორფოლოგიური ანალიზი აქ არაპროპორციულია. საკმარისია ხშირი
  დაბოლოებების მოჭრა: ფუძე ("ტელევიზორ") ორივე ფორმის ქვესტრიქონია.

  მოკლე სიტყვას არ ვეხებით, თორემ "უთო" → "უთ" ცრუ დამთხვევებს გამოიღებდა.
*/
const SUFFIXES = ["ებისთვის", "ებიდან", "ებში", "ებზე", "ების", "ებს", "ები", "ისთვის", "ის", "ში", "ზე", "ს", "ი"];
const MIN_STEM_LENGTH = 5;

function stem(word: string): string {
  if (word.length < MIN_STEM_LENGTH) return word;
  for (const suffix of SUFFIXES) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 4) {
      return word.slice(0, -suffix.length);
    }
  }
  return word;
}

/**
 * ერთი სიტყვის ყველა საძებნი ვარიანტი: თვითონ, ფუძე, სინონიმები და
 * თითოეულის ტრანსლიტერაცია.
 */
export function expandWord(word: string): string[] {
  const base = normalize(word);
  if (!base) return [];

  // სინონიმებს სრულ ფორმაზეც ვეძებთ და ფუძეზეც — ლექსიკონში ორივე შეიძლება იყოს
  const roots = new Set<string>([base, stem(base)]);
  for (const root of [...roots]) {
    for (const synonym of SYNONYM_INDEX.get(root) ?? []) roots.add(synonym);
  }

  const variants = new Set<string>();
  for (const root of roots) {
    variants.add(root);
    variants.add(stem(root));
    variants.add(transliterate(root));
    variants.add(transliterate(stem(root)));
  }

  return [...variants].filter(Boolean);
}

/**
 * პროდუქტის საძებნი ტექსტი: ორიგინალიც და ტრანსლიტერირებულიც.
 *
 * ტრანსლიტერაცია ორივე მხარეს გვჭირდება — "სამსუნგი" → "samsungi", რაც
 * "samsung"-ს შეიცავს, ხოლო ქართული დასახელება "მაცივარი" → "matsivari"
 * ლათინურად აკრეფილ მოთხოვნასაც პასუხობს.
 */
export function buildHaystack(parts: Array<string | undefined>): string {
  const raw = normalize(parts.filter(Boolean).join(" "));
  const latin = transliterate(raw);
  return raw === latin ? raw : `${raw} ${latin}`;
}

/*
  ⚠ დამთხვევა სიტყვის საზღვარზეა და არა ნებისმიერ ქვესტრიქონზე.

  თავისუფალი ქვესტრიქონი ცრუ შედეგებს აფეთქებდა: "tv" ორასოიანი სინონიმია
  და ტრანსლიტერირებულ ქართულში "თვ"-ს ემთხვეოდა, ანუ "24 თვე" → "24 tve"
  დამთხვევად ითვლებოდა. შედეგად "ტელევიზორი" 78-დან 31 პროდუქტს პოულობდა,
  პირველ ადგილას მინი ტრაქტორით.

  - გრძელი ვარიანტი (4+) სიტყვის დასაწყისს ემთხვევა — ეს ფუძეს ამუშავებს
    ("ტელევიზორ" → "ტელევიზორები")
  - მოკლე ვარიანტი (3-მდე) მთელ სიტყვას უნდა დაემთხვეს — "lg" და "s24"
    მუშაობს, "tv" კი ცრუ დამთხვევებს აღარ იძლევა და სინონიმით გადის
*/
const WHOLE_WORD_MAX = 3;

export function matchesQuery(haystack: string, query: string): boolean {
  const queryWords = normalize(query).split(" ").filter(Boolean);
  if (queryWords.length === 0) return false;

  const haystackWords = haystack.split(" ");

  return queryWords.every((word) =>
    expandWord(word).some((variant) =>
      variant.length <= WHOLE_WORD_MAX
        ? haystackWords.includes(variant)
        : haystackWords.some((w) => w.startsWith(variant)),
    ),
  );
}
