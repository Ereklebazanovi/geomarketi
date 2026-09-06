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

/**
 * „გარანტია გარანტია" → „გარანტია".
 *
 * ⚠ ნამდვილი მონაცემია და არა თეორია: მომწოდებლის ტექსტის კოპირებისას
 * სახელი ხშირად ორჯერ ისმება. ცხრილში ეს ორჯერ დაწერილ სიტყვად ჩანს.
 * მხოლოდ ზუსტი გამეორება სწორდება: „ფერი ფერი" კი, „მინის კარი" არა.
 */
function collapseRepeat(label: string): string {
  const half = label.length >> 1;
  const left = label.slice(0, half).trim();
  const right = label.slice(half).trim();
  return left && left.toLowerCase() === right.toLowerCase() ? left : label;
}

/** მხედრული ასოები — თუ ერთიც არის, ხაზი მთავრულით დაწერილი სახელი აღარაა. */
const MKHEDRULI = /[ა-ჿ]/;
/** მთავრული — სწორედ ის ხდის ხაზს „სახელად", იხ. `isUppercaseLabel`. */
const MTAVRULI = /[Ა-Ჿ]/;
/** დასაშვები სიმბოლოები მთავრულ სახელში (ლათინური მაიუსკული და ციფრებიც). */
const NOT_UPPERCASE_LINE = /[^Ა-ᲿA-Z0-9\s.,()\/&+-]/;

/**
 * „ᲖᲝᲛᲐ" და შემდეგ ხაზზე „897*706*1765მმ" — მომწოდებლების მეორე გავრცელებული
 * ფორმა, სადაც ორწერტილი საერთოდ არ წერია და სახელი მთავრულითაა.
 *
 * ⚠ მთავრული სავალდებულოა. მარტო ლათინური მაიუსკული საკმარისი იყო და ეს
 * ცხრილს ტეხდა: „CI SLOT" + შემდეგი ხაზი „ხმის სისტემა" (განყოფილების
 * სათაური) წყვილად იკითხებოდა, „DVB-S2" + „DVB-T2" კი ერთმანეთის
 * მნიშვნელობად. ლათინური მაიუსკულით დაწერილი ხაზი ტექნიკის აღწერაში
 * თითქმის ყოველთვის ფუნქციის სახელია („VGA", „USB Play") და არა სახელი,
 * რომელსაც მნიშვნელობა მოსდევს.
 */
function isUppercaseLabel(line: string): boolean {
  if (line.length > MAX_LABEL || line.includes(":")) return false;
  if (MKHEDRULI.test(line)) return false;
  if (NOT_UPPERCASE_LINE.test(line)) return false;
  return MTAVRULI.test(line);
}

/*
  ⚠ გამეორებული სტრიქონების ავტომატური მოცილება ვცადე და უკან დავხიე.
  ერთ აღწერაში ორი-სამი ტექნიკაა (მაცივარი + საჩუქრად ტელევიზორი,
  ჩასაშენებელი სამეული) და „ძაბვა: 220-240 V", „ფერი", „კომპრესორების
  რაოდენობა" თითოეულზე კანონიერად მეორდება: გაზომვით ხუთი ნამდვილი
  სტრიქონი იკარგებოდა. ბოლოში ორჯერ ჩასმული ხაზი ტექსტის ხარვეზია და
  პანელში უნდა გასწორდეს, გამოტანაში კი არა.
*/

/** მნიშვნელობის ხაზი გრძელ წინადადებას არ უნდა ჰგავდეს. */
const MAX_VALUE = 60;

function looksLikeLabel(line: string): boolean {
  return line.length <= MAX_LABEL && !/\d/.test(line);
}

/** მნიშვნელობა ან ციფრიანია („400 W", „5"), ან ერთსიტყვიანი („თეთრი"). */
function looksLikeValue(line: string): boolean {
  if (line.length > MAX_VALUE) return false;
  return /\d/.test(line) || !line.includes(" ");
}

/**
 * ორხაზიანი ცხრილი: სახელი ერთ ხაზზე, მნიშვნელობა მეორეზე, ორწერტილის გარეშე.
 *
 * ⚠ ნამდვილი შემთხვევა (მიქსერი HM0293-B): 34 ხაზი, სადაც „ფერი" და
 * „თეთრი" ცალ-ცალკე ხაზზეა. აქამდე პარსერი წყვილს ერთი ხაზით აცდენდა
 * („400 W => მასალა"), ანუ ცხრილი ტყუოდა.
 *
 * ზღვარი მკაცრია, თორემ უბრალო ჩამონათვალი („USB Play", „Wi-Fi Direct")
 * წყვილებად დაიშლებოდა: ორწერტილი და ტაბულაცია ტექსტში საერთოდ არ უნდა
 * იყოს, ხაზები რვაზე მეტი, და თითქმის ყველა წყვილი სახელს და მნიშვნელობას
 * უნდა ჰგავდეს.
 */
function isTwoLineTable(lines: string[]): boolean {
  if (lines.length < 8) return false;
  if (lines.some((line) => line.includes(":") || line.includes("\t"))) return false;

  const total = Math.floor(lines.length / 2);
  let pairs = 0;
  for (let i = 0; i + 1 < lines.length; i += 2) {
    if (looksLikeLabel(lines[i]) && looksLikeValue(lines[i + 1])) pairs++;
  }

  return pairs >= 4 && pairs >= total * 0.8;
}

export function parseSpecSheet(text: string): SpecBlock[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => clean(line))
    .filter(Boolean);

  const blocks: SpecBlock[] = [];

  if (isTwoLineTable(lines)) {
    for (let i = 0; i < lines.length; i += 2) {
      const label = lines[i];
      const value = lines[i + 1];
      if (value) blocks.push({ kind: "row", label, value });
      else blocks.push({ kind: "item", text: label });
    }
    return blocks;
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    /*
      ტაბულაციით გაყოფილი ხაზი: ცხრილიდან (Excel, საიტის ცხრილი) ჩასმისას
      სახელი და მნიშვნელობა სწორედ ასე მოდის და ორწერტილი არსად წერია.
      ნამდვილი შემთხვევა: „ფერი⇥INOX/ ნაცრისფერი" — შვიდი წყვილი, რომელიც
      აქამდე ჩამონათვალად იხატებოდა.
    */
    const tab = line.indexOf("\t");
    if (tab > 0 && tab <= MAX_LABEL) {
      const label = line.slice(0, tab).trim();
      const value = line.slice(tab + 1).replace(/\t+/g, " ").trim();
      if (label && value) {
        blocks.push({ kind: "row", label, value });
        continue;
      }
    }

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

  return blocks.map((block) =>
    block.kind === "row" ? { ...block, label: collapseRepeat(block.label) } : block,
  );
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
