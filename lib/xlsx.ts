import { deflateRawSync } from "node:zlib";

/**
 * მინიმალური XLSX — ერთი ფურცელი, **დამოკიდებულების გარეშე**.
 *
 * ⚠ რატომ არა ბიბლიოთეკა: ექსპორტს ერთი ცხრილი სჭირდება — სვეტის სიგანე,
 * მუქი სათაური, გაყინული პირველი ხაზი, ფილტრი, რიცხვი რიცხვად და თარიღი
 * თარიღად. ამისთვის საკმარისია ხუთი XML ფაილი ZIP-ში. `exceljs` ათობით
 * დამოკიდებულებას ჩამოიყოლებდა, `xlsx`-ის npm ვერსია კი მოძველებულია.
 *
 * ⚠ რატომ არა CSV: CSV-ს არც სიგანე აქვს, არც სტილი, ხოლო Excel მას
 * Windows-ის რეგიონული პარამეტრით კითხულობს — ka-GE/ru-RU-ზე ყველაფერი ერთ
 * სვეტში ჩანდა. XLSX ამ პარამეტრზე დამოკიდებული არ არის.
 *
 * ⚠ ფორმულის ინექცია აქ შეუძლებელია: ტექსტი `inlineStr`-ად იწერება და
 * Excel მას არასოდეს ასრულებს. ფორმულა მხოლოდ `<f>` ელემენტია, ასეთს კი
 * არ ვწერთ.
 *
 * ⚠ `node:zlib` — ფაილი მხოლოდ სერვერზე და ტესტებში მუშაობს.
 */

export type XlsxColumnKind = "text" | "money" | "date";

export type XlsxColumn = {
  header: string;
  /**
   * რიცხვის ფორმატი. ⚠ ტექსტი ნებისმიერ სვეტში ტექსტად რჩება — ასე
   * „შესათანხმებელი" ფულის სვეტში დგას და `SUM` მას უბრალოდ გამოტოვებს.
   */
  kind: XlsxColumnKind;
};

/** `date` სვეტში რიცხვი Excel-ის სერიული თარიღია — იხ. `excelSerial`. */
export type XlsxCell = string | number | null;

export type XlsxSheet = {
  name: string;
  columns: readonly XlsxColumn[];
  rows: readonly (readonly XlsxCell[])[];
};

const DAY_MS = 24 * 60 * 60 * 1000;
/** 1970-01-01 Excel-ის 1900 სისტემაში */
const EXCEL_EPOCH_OFFSET = 25569;

/**
 * epoch ms → Excel-ის სერიული თარიღი.
 *
 * ⚠ Excel თარიღს საათის სარტყლის გარეშე ინახავს, ანუ „კედლის საათად".
 * `offsetMs` სწორედ იმ სარტყლისაა, რომლის საათიც უჯრაში უნდა ჩანდეს.
 */
export function excelSerial(ms: number, offsetMs = 0): number {
  return (ms + offsetMs) / DAY_MS + EXCEL_EPOCH_OFFSET;
}

// ── სტილები (`cellXfs`-ის ინდექსები, იხ. STYLES_XML) ──
const STYLE_HEADER = 1;
const STYLE_MONEY = 2;
const STYLE_DATE = 3;
/**
 * ტექსტი რიცხვით სვეტში („შესათანხმებელი"), მარჯვნივ სწორებული.
 *
 * ⚠ მარცხნივ სწორებული ტექსტი ამობეჭდილზე წინა სვეტის რიცხვს ეკვროდა
 * (`1,450.00შესათანხმებელი`) — ბადის ხაზები ქაღალდზე არ ჩანს.
 */
const STYLE_RIGHT_TEXT = 4;

const NUMBER_STYLE: Record<XlsxColumnKind, number> = {
  text: 0,
  money: STYLE_MONEY,
  date: STYLE_DATE,
};

/**
 * `yyyy-mm-dd hh:mm` — 16 სიმბოლო, მარაგით.
 *
 * ⚠ ვიწრო სვეტში Excel თარიღის ნაცვლად `#####`-ს აჩვენებს, ხოლო
 * Calibri-ს არმქონე კომპიუტერზე ციფრები უფრო განიერია.
 */
const DATE_DISPLAY_LENGTH = 18;

const MIN_WIDTH = 8;
const MAX_WIDTH = 60;

/**
 * XML-ში დაუშვებელი სიმბოლოების მოცილება და escape.
 *
 * ⚠ ერთი მართვის სიმბოლო (მაგ. `\u0001` ჩაკოპირებულ მისამართში) მთელ
 * ფაილს „დაზიანებულად" აქცევდა და Excel მის აღდგენას შესთავაზებდა.
 * ასეთი სიმბოლო მყიდველის ტექსტიდან შეიძლება მოვიდეს, ამიტომ იჭრება.
 */
export function xmlText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 0 → `A`, 25 → `Z`, 26 → `AA` */
export function columnLetter(index: number): string {
  let n = index + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

/**
 * ქართული ასოები Calibri-ში არ არის და Excel მათ Sylfaen-ით ხატავს,
 * რომელიც ლათინურზე განიერია — ამიტომ ტექსტს 1.2-ჯერადი მარაგი აქვს.
 * ციფრებს (თარიღი, თანხა) ეს მარაგი არ სჭირდება და სვეტს ტყუილად აგანიერებდა.
 */
const TEXT_WIDTH_FACTOR = 1.2;

function textWidth(text: string): number {
  /* რამდენიმე ხაზიანი ტექსტი — ყველაზე გრძელი ხაზი */
  return Math.max(...text.split("\n").map((line) => line.length)) * TEXT_WIDTH_FACTOR;
}

function cellWidth(cell: XlsxCell, kind: XlsxColumnKind): number {
  if (cell === null) return 0;
  if (typeof cell === "string") return textWidth(cell);
  if (kind === "date") return DATE_DISPLAY_LENGTH;
  /* `#,##0.00`: ციფრები + ათასეულების გამყოფი + `.00` */
  const integerDigits = String(Math.trunc(Math.abs(cell))).length;
  return integerDigits + Math.floor((integerDigits - 1) / 3) + 3;
}

/**
 * სვეტის სიგანე შიგთავსის მიხედვით.
 *
 * ⚠ ზედა ზღვარი იმისთვისაა, რომ გრძელმა მისამართმა ცხრილი ეკრანს არ
 * გაუსწროს; ქვედა — რომ ვიწრო სვეტის სათაური არ დაიჭყლიტოს.
 */
export function columnWidths(sheet: XlsxSheet): number[] {
  return sheet.columns.map((column, i) => {
    let widest = textWidth(column.header);
    for (const row of sheet.rows) widest = Math.max(widest, cellWidth(row[i] ?? null, column.kind));
    const width = Math.ceil(widest) + 2;
    return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width));
  });
}

function cellXml(ref: string, cell: XlsxCell, numberStyle: number, textStyle = 0): string {
  if (cell === null) return "";

  if (typeof cell === "number") {
    if (!Number.isFinite(cell)) return "";
    const style = numberStyle ? ` s="${numberStyle}"` : "";
    return `<c r="${ref}"${style}><v>${cell}</v></c>`;
  }

  if (cell === "") return "";
  const style = textStyle ? ` s="${textStyle}"` : "";
  return `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlText(cell)}</t></is></c>`;
}

const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const NS_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const NS_PKG_REL = "http://schemas.openxmlformats.org/package/2006/relationships";

function sheetXml(sheet: XlsxSheet): string {
  const lastColumn = columnLetter(Math.max(0, sheet.columns.length - 1));
  const lastRow = sheet.rows.length + 1;
  const range = `A1:${lastColumn}${lastRow}`;

  const cols = columnWidths(sheet)
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join("");

  const header = sheet.columns
    .map((c, i) => cellXml(`${columnLetter(i)}1`, c.header, 0, STYLE_HEADER))
    .join("");

  const body = sheet.rows
    .map((row, r) => {
      const n = r + 2;
      const cells = sheet.columns
        .map((c, i) =>
          cellXml(
            `${columnLetter(i)}${n}`,
            row[i] ?? null,
            NUMBER_STYLE[c.kind],
            c.kind === "text" ? 0 : STYLE_RIGHT_TEXT,
          ),
        )
        .join("");
      return `<row r="${n}">${cells}</row>`;
    })
    .join("");

  /*
    ⚠ ელემენტების თანმიმდევრობა სქემით ფიქსირებულია (sheetPr → dimension →
    sheetViews → sheetFormatPr → cols → sheetData → autoFilter →
    printOptions → pageMargins → pageSetup). არევისას Excel ფაილს
    „აღდგენით" ხსნის.

    ⚠ ბეჭდვა: A4, ჰორიზონტალურად, სიგანეში ერთ გვერდზე. მის გარეშე
    13 სვეტი ექვს გვერდზე იშლებოდა და ბუღალტერს ფურცლების წებება
    მოუწევდა. სიმაღლე შეზღუდული არ არის (`fitToHeight="0"`). ბადის ხაზები
    ქაღალდზეც იბეჭდება — მათ გარეშე მარჯვნივ სწორებული თარიღი მეზობელ
    სვეტს ეკვროდა.
  */
  return (
    `${XML_HEAD}<worksheet xmlns="${NS_MAIN}" xmlns:r="${NS_REL}">` +
    `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<dimension ref="${range}"/>` +
    `<sheetViews><sheetView workbookViewId="0">` +
    `<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>` +
    `<selection pane="bottomLeft" activeCell="A2" sqref="A2"/>` +
    `</sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="15"/>` +
    `<cols>${cols}</cols>` +
    `<sheetData><row r="1">${header}</row>${body}</sheetData>` +
    `<autoFilter ref="${range}"/>` +
    `<printOptions gridLines="1"/>` +
    `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>` +
    `<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>` +
    `</worksheet>`
  );
}

function workbookXml(sheet: XlsxSheet): string {
  const lastColumn = columnLetter(Math.max(0, sheet.columns.length - 1));
  const name = xmlText(sheet.name);
  const quoted = `'${name.replace(/'/g, "''")}'`;
  /* ფილტრს Excel ამ დამალულ სახელს უკავშირებს; მის გარეშე ფილტრი ზოგჯერ იკარგება */
  const filterRef = `${quoted}!$A$1:$${lastColumn}$${sheet.rows.length + 1}`;

  return (
    `${XML_HEAD}<workbook xmlns="${NS_MAIN}" xmlns:r="${NS_REL}">` +
    `<bookViews><workbookView/></bookViews>` +
    `<sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets>` +
    `<definedNames>` +
    `<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">${filterRef}</definedName>` +
    /* ამობეჭდვისას სათაური ყოველ გვერდზე მეორდება */
    `<definedName name="_xlnm.Print_Titles" localSheetId="0">${quoted}!$1:$1</definedName>` +
    `</definedNames>` +
    `</workbook>`
  );
}

const CONTENT_TYPES_XML =
  `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
  `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
  `<Default Extension="xml" ContentType="application/xml"/>` +
  `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
  `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
  `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
  `</Types>`;

const ROOT_RELS_XML =
  `${XML_HEAD}<Relationships xmlns="${NS_PKG_REL}">` +
  `<Relationship Id="rId1" Type="${NS_REL}/officeDocument" Target="xl/workbook.xml"/>` +
  `</Relationships>`;

const WORKBOOK_RELS_XML =
  `${XML_HEAD}<Relationships xmlns="${NS_PKG_REL}">` +
  `<Relationship Id="rId1" Type="${NS_REL}/worksheet" Target="worksheets/sheet1.xml"/>` +
  `<Relationship Id="rId2" Type="${NS_REL}/styles" Target="styles.xml"/>` +
  `</Relationships>`;

/**
 * სტილები. ინდექსები `STYLE_*` მუდმივებს ემთხვევა:
 * 0 ჩვეულებრივი · 1 სათაური (მუქი, ნაცრისფერ ფონზე) · 2 ფული `#,##0.00` ·
 * 3 თარიღი `yyyy-mm-dd hh:mm` · 4 ტექსტი მარჯვნივ (რიცხვით სვეტში).
 *
 * ⚠ `fills`-ის პირველი ორი ჩანაწერი (`none`, `gray125`) სავალდებულოა —
 * Excel მათ რეზერვირებულად თვლის და მესამე ფონი მხოლოდ მათ შემდეგ მუშაობს.
 */
const STYLES_XML =
  `${XML_HEAD}<styleSheet xmlns="${NS_MAIN}">` +
  `<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd hh:mm"/></numFmts>` +
  `<fonts count="2">` +
  `<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>` +
  `<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>` +
  `</fonts>` +
  `<fills count="3">` +
  `<fill><patternFill patternType="none"/></fill>` +
  `<fill><patternFill patternType="gray125"/></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/><bgColor indexed="64"/></patternFill></fill>` +
  `</fills>` +
  `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="5">` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
  `<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="right"/></xf>` +
  `</cellXfs>` +
  `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
  `</styleSheet>`;

// ── ZIP ──

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/**
 * ⚠ საკუთარი CRC32 და არა `zlib.crc32`: ის მხოლოდ Node 20.15/22.2-დან
 * არსებობს, Vercel-ის runtime-ის ვერსია კი ჩვენი კონტროლის გარეთაა.
 */
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

type ZipEntry = { name: string; data: Uint8Array };

/** DOS-ის თარიღი ფიქსირებულია (1980-01-01): ერთი შიგთავსი = ერთი ფაილი, ბაიტამდე */
const DOS_TIME = 0;
const DOS_DATE = (0 << 9) | (1 << 5) | 1;

/**
 * ZIP, deflate-ით (method 8). მხოლოდ ის, რაც XLSX-ს სჭირდება: ერთი დისკი,
 * კომენტარის და ZIP64-ის გარეშე. 2 000 შეკვეთა ამ ზღვრებს შორს ვერ მიუახლოვდება.
 */
export function zip(entries: readonly ZipEntry[]): Uint8Array {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const compressed = deflateRawSync(entry.data);
    const crc = crc32(entry.data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0, 6); // flags
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28); // extra

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // version made by
    central.writeUInt16LE(20, 6); // version needed
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(entry.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    // extra (30), comment (32), disk (34), internal attrs (36), external attrs (38) — ნულები
    central.writeUInt32LE(offset, 42);

    locals.push(local, name, compressed);
    centrals.push(central, name);
    offset += local.length + name.length + compressed.length;
  }

  const centralSize = centrals.reduce((sum, b) => sum + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);

  return new Uint8Array(Buffer.concat([...locals, ...centrals, end]));
}

export function buildXlsx(sheet: XlsxSheet): Uint8Array {
  const utf8 = (text: string) => new Uint8Array(Buffer.from(text, "utf8"));

  return zip([
    { name: "[Content_Types].xml", data: utf8(CONTENT_TYPES_XML) },
    { name: "_rels/.rels", data: utf8(ROOT_RELS_XML) },
    { name: "xl/workbook.xml", data: utf8(workbookXml(sheet)) },
    { name: "xl/_rels/workbook.xml.rels", data: utf8(WORKBOOK_RELS_XML) },
    { name: "xl/styles.xml", data: utf8(STYLES_XML) },
    { name: "xl/worksheets/sheet1.xml", data: utf8(sheetXml(sheet)) },
  ]);
}

export const XLSX_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
