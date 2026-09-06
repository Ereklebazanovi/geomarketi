/**
 * აღწერის ველში ჩასმული მახასიათებლების ამოცნობა.
 *
 * ⚠ რატომ არსებობს: პანელს აქვს მახასიათებლების ცხრილი, მაგრამ პრაქტიკაში
 * ტექსტი მომწოდებლის საიტიდან პირდაპირ აღწერაში ისმება. 2026-09-06-ის
 * გაზომვით 34 პროდუქტიდან ცხრილს **არც ერთი** არ იყენებდა, აღწერა კი
 * 28-ს სიის სახით ჰქონდა. `whitespace-pre-line` ასეთ ტექსტს ერთ სვეტად,
 * ხაზ-ხაზ ხატავდა და გვერდი გაწელილი და უსახური ჩანდა.
 *
 * ამიტომ ტექსტი აქ იშლება ბლოკებად და ცხრილივით იხატება. მონაცემი არსად
 * იცვლება: ეს მხოლოდ გამოტანაა, პანელში იგივე ტექსტი რჩება.
 *
 * ⚠ ეს ჰევრისტიკაა და არა პარსერი მკაცრი ფორმატისთვის. ამიტომ შედეგი
 * მხოლოდ მაშინ გამოიყენება, თუ ნამდვილი „სახელი: მნიშვნელობა" წყვილი
 * საკმარისად ბევრია (`isSpecSheet`) — თორემ ჩვეულებრივი აღწერა, სადაც
 * ორიოდე ორწერტილია, ცხრილად დაიხატებოდა და უარესი გამოვიდოდა.
 */

export type SpecBlock =
  /** ჯგუფის სათაური: „ეკრანი", „კამერა" */
  | { kind: "group"; title: string }
  /** სახელი და მნიშვნელობა */
  | { kind: "row"; label: string; value: string }
  /** უბრალო ჩამონათვალი, სადაც წყვილი არ არის: „USB Play" */
  | { kind: "item"; text: string };

/** ჩამონათვალის ნიშნები, რომლებსაც მომწოდებლები იყენებენ. */
const BULLET = /^[•·▪◦*\-–—]\s*/;

/** სახელი გრძელი წინადადება არ უნდა იყოს, თორემ პროზაც წყვილად ჩაითვლება. */
const MAX_LABEL = 60;

/** ჯგუფის სათაური მოკლეა და ორწერტილი არ აქვს. */
const MAX_GROUP = 45;

function clean(line: string): string {
  return line.replace(BULLET, "").trim();
}

/** მხედრული ასოები — თუ ერთიც არის, ხაზი მთავრულით დაწერილი სახელი აღარაა. */
const MKHEDRULI = /[ა-ჿ]/;
/** მთავრული და ლათინური მაიუსკული. */
const UPPERCASE = /[Ა-Ჿ A-Z]/;
const NOT_UPPERCASE_LINE = /[^Ა-ᲿA-Z0-9\s.,()\/&+-]/;

/**
 * „ᲖᲝᲛᲐ" და შემდეგ ხაზზე „897*706*1765მმ" — მომწოდებლების მეორე გავრცელებული
 * ფორმა, სადაც ორწერტილი საერთოდ არ წერია და სახელი მთავრულითაა.
 */
function isUppercaseLabel(line: string): boolean {
  if (line.length > MAX_LABEL || line.includes(":")) return false;
  if (MKHEDRULI.test(line)) return false;
  if (NOT_UPPERCASE_LINE.test(line)) return false;
  return UPPERCASE.test(line);
}

export function parseSpecSheet(text: string): SpecBlock[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => clean(line))
    .filter(Boolean);

  const blocks: SpecBlock[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const colon = line.indexOf(":");

    // „სახელი: მნიშვნელობა" ერთ ხაზზე
    if (colon > 0 && colon <= MAX_LABEL) {
      const label = line.slice(0, colon).trim();
      const value = line.slice(colon + 1).trim();

      if (value) {
        blocks.push({ kind: "row", label, value });
        continue;
      }

      /*
        „სახელი:" და მნიშვნელობა შემდეგ ხაზზე — ყველაზე გავრცელებული
        ფორმა, როცა ტექსტი ცხრილიდან არის დაკოპირებული.
      */
      const next = lines[i + 1];
      if (next && !next.includes(":")) {
        blocks.push({ kind: "row", label, value: next });
        i++;
        continue;
      }

      blocks.push({ kind: "group", title: label });
      continue;
    }

    const next = lines[i + 1];

    /*
      მთავრულით დაწერილი სახელი, მნიშვნელობა კი შემდეგ ხაზზე.
      ⚠ ციფრიანი ხაზი მნიშვნელობად ითვლება მაშინაც, როცა ის თავად
      მაიუსკულია: მოდელის კოდი („MERS530FGE02") სწორედ ასეთია და
      უამისოდ სახელთან წყვილში ვერ ხვდებოდა.
    */
    const nextIsValue = Boolean(next) && (!isUppercaseLabel(next) || /\d/.test(next));
    if (isUppercaseLabel(line) && next && nextIsValue) {
      blocks.push({ kind: "row", label: line, value: next });
      i++;
      continue;
    }

    // ორწერტილის გარეშე: მოკლე ხაზი წყვილების წინ ჯგუფის სათაურია
    const nextIsRow = Boolean(next && next.includes(":"));
    if (line.length <= MAX_GROUP && nextIsRow) {
      blocks.push({ kind: "group", title: line });
      continue;
    }

    blocks.push({ kind: "item", text: line });
  }

  return blocks;
}

/**
 * ღირს თუ არა ცხრილად დახატვა.
 *
 * ოთხი წყვილი ზღვარია: სამამდე ჩვეულებრივი აღწერაც აგროვებს (მაგალითად
 * „გარანტია: 2 წელი" ერთ აბზაცში) და ცხრილი მას გააფუჭებდა.
 */
export function isSpecSheet(blocks: SpecBlock[]): boolean {
  return blocks.filter((block) => block.kind === "row").length >= 4;
}
