import { test } from "node:test";
import assert from "node:assert/strict";
import { crc32 as zlibCrc32, inflateRawSync } from "node:zlib";
import {
  buildXlsx,
  columnLetter,
  columnWidths,
  crc32,
  excelSerial,
  xmlText,
  type XlsxSheet,
} from "../lib/xlsx.ts";

/*
  ⚠ ZIP-ს აქ საკუთარი, დამოუკიდებელი წამკითხველი კითხულობს, CRC კი
  Node-ის ჩაშენებული `zlib.crc32`-ით მოწმდება და არა ჩვენით — სხვაგვარად
  ტესტი იმავე შეცდომას გაიმეორებდა, რასაც ამოწმებს.
*/
function unzip(file: Uint8Array): Map<string, string> {
  const buf = Buffer.from(file);
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(eocd >= 0, "ZIP-ის ბოლოს ჩანაწერი არ არის");

  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = new Map<string, string>();

  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(p), 0x02014b50, "ცენტრალური ჩანაწერის ხელმოწერა");
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const compressedSize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLength = buf.readUInt16LE(p + 28);
    const extraLength = buf.readUInt16LE(p + 30);
    const commentLength = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLength);

    assert.equal(buf.readUInt32LE(localOffset), 0x04034b50, `${name}: ლოკალური ხელმოწერა`);
    const localNameLength = buf.readUInt16LE(localOffset + 26);
    const localExtraLength = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const raw = buf.subarray(dataStart, dataStart + compressedSize);
    const data = method === 8 ? inflateRawSync(raw) : raw;

    assert.equal(data.length, size, `${name}: ზომა`);
    assert.equal(zlibCrc32(data), crc, `${name}: CRC`);
    files.set(name, data.toString("utf8"));

    p += 46 + nameLength + extraLength + commentLength;
  }

  return files;
}

const SAMPLE: XlsxSheet = {
  name: "შეკვეთები",
  columns: [
    { header: "შეკვეთა", kind: "text" },
    { header: "თარიღი", kind: "date" },
    { header: "ჯამი (₾)", kind: "money" },
  ],
  rows: [
    ["GM26090002", excelSerial(Date.UTC(2026, 8, 27, 10, 5), 4 * 3600_000), 899],
    ["GM26090003", null, "შესათანხმებელი"],
  ],
};

// ── საშენი ბლოკები ──

test("crc32 ემთხვევა zlib-ს და სტანდარტის საკონტროლო მნიშვნელობას", () => {
  assert.equal(crc32(Buffer.from("123456789")), 0xcbf43926);
  const georgian = Buffer.from("ჭურჭლის სარეცხი მანქანა", "utf8");
  assert.equal(crc32(georgian), zlibCrc32(georgian));
  assert.equal(crc32(new Uint8Array()), 0);
});

test("სვეტის ასოები", () => {
  assert.equal(columnLetter(0), "A");
  assert.equal(columnLetter(12), "M");
  assert.equal(columnLetter(25), "Z");
  assert.equal(columnLetter(26), "AA");
  assert.equal(columnLetter(51), "AZ");
  assert.equal(columnLetter(52), "BA");
  assert.equal(columnLetter(701), "ZZ");
  assert.equal(columnLetter(702), "AAA");
});

test("xmlText: escape და დაუშვებელი სიმბოლოები", () => {
  assert.equal(xmlText(`a & b <c> "d"`), "a &amp; b &lt;c&gt; &quot;d&quot;");
  assert.equal(xmlText("ქუთაისი\u0001\u0008\u000B"), "ქუთაისი", "მართვის სიმბოლო ფაილს აზიანებდა");
  assert.equal(xmlText("ხაზი 1\nხაზი 2\tტაბი"), "ხაზი 1\nხაზი 2\tტაბი", "\\n და \\t დასაშვებია");
  assert.equal(xmlText("a\uD800b"), "ab", "ცალი სუროგატი იჭრება");
  assert.equal(xmlText("😀"), "😀", "სრული წყვილი რჩება");
});

test("excelSerial: Excel-ის ათვლა და თბილისის საათი", () => {
  assert.equal(excelSerial(0), 25569, "1970-01-01");
  const serial = excelSerial(Date.UTC(2026, 8, 26, 22, 30), 4 * 3600_000);
  /* 22:30 UTC = 27 სექტემბერი, 02:30 თბილისით */
  assert.equal(Math.floor(serial), Math.floor(excelSerial(Date.UTC(2026, 8, 27))));
  assert.ok(Math.abs((serial % 1) - 2.5 / 24) < 1e-9);
});

test("სიგანე: შიგთავსზე იზრდება, მაგრამ ზღვრებს შიგნით რჩება", () => {
  const widths = columnWidths({
    name: "x",
    columns: [
      { header: "ა", kind: "text" },
      { header: "ბ", kind: "text" },
      { header: "თანხა", kind: "money" },
    ],
    rows: [["ა", "ძალიან ".repeat(30), 1234567.5]],
  });
  assert.equal(widths[0], 8, "მინიმუმი");
  assert.equal(widths[1], 60, "მაქსიმუმი — გრძელი მისამართი ეკრანს არ გაუსწრებს");
  /* `1,234,567.50` — 12 სიმბოლო; ციფრებს ქართული ტექსტის მარაგი არ სჭირდება */
  assert.equal(widths[2], 12 + 2);
});

test("სათაურის სიგანე ითვლება ცარიელ სვეტზეც", () => {
  const [width] = columnWidths({
    name: "x",
    columns: [{ header: "ბანკის საკომისიო (₾)", kind: "money" }],
    rows: [[null]],
  });
  assert.equal(width, Math.ceil("ბანკის საკომისიო (₾)".length * 1.2) + 2);
});

// ── ფაილი ──

test("ZIP სწორია და ყველა სავალდებულო ნაწილი ადგილზეა", () => {
  const files = unzip(buildXlsx(SAMPLE));
  assert.deepEqual(
    [...files.keys()].sort(),
    [
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/workbook.xml",
      "xl/worksheets/sheet1.xml",
    ],
  );
});

test("ფურცელი: სათაური, გაყინული ხაზი, ფილტრი, სიგანეები", () => {
  const sheet = unzip(buildXlsx(SAMPLE)).get("xl/worksheets/sheet1.xml")!;

  assert.ok(sheet.includes('<dimension ref="A1:C3"/>'));
  assert.ok(
    sheet.includes('<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'),
    "პირველი ხაზი გაყინულია — სათაური სქროლზე ჩანს",
  );
  assert.ok(sheet.includes('<autoFilter ref="A1:C3"/>'));
  assert.equal((sheet.match(/<col /g) ?? []).length, 3);
  assert.ok(sheet.includes('<c r="A1" s="1" t="inlineStr"><is><t xml:space="preserve">შეკვეთა</t></is></c>'));
});

test("ფურცელი: რიცხვი რიცხვად, თარიღი და ფული სტილით, ტექსტი ტექსტად", () => {
  const sheet = unzip(buildXlsx(SAMPLE)).get("xl/worksheets/sheet1.xml")!;

  assert.match(sheet, /<c r="B2" s="3"><v>46292\.\d+<\/v><\/c>/, "თარიღი — სერიული რიცხვი");
  assert.ok(sheet.includes('<c r="C2" s="2"><v>899</v></c>'), "ფული — რიცხვი, #,##0.00");
  assert.ok(
    sheet.includes('<c r="C3" s="4" t="inlineStr"><is><t xml:space="preserve">შესათანხმებელი</t></is></c>'),
    "ტექსტი ფულის სვეტში ტექსტად რჩება (SUM მას გამოტოვებს) და მარჯვნივ სწორდება",
  );
  assert.ok(sheet.includes('<c r="A2" t="inlineStr">'), "ტექსტურ სვეტში ტექსტი ჩვეულებრივია");
  assert.ok(!sheet.includes('r="B3"'), "ცარიელი უჯრა არ იწერება");
});

test("ფორმულა არასოდეს იწერება — მყიდველის `=` ტექსტია", () => {
  const sheet = unzip(
    buildXlsx({ ...SAMPLE, rows: [['=HYPERLINK("http://x","y")', null, null]] }),
  ).get("xl/worksheets/sheet1.xml")!;

  assert.ok(!sheet.includes("<f>"));
  assert.ok(sheet.includes("=HYPERLINK(&quot;http://x&quot;,&quot;y&quot;)"));
});

test("უსასრულო ან NaN რიცხვი ფაილს არ აზიანებს", () => {
  const sheet = unzip(
    buildXlsx({ ...SAMPLE, rows: [["x", Number.NaN, Number.POSITIVE_INFINITY]] }),
  ).get("xl/worksheets/sheet1.xml")!;
  assert.ok(!sheet.includes("NaN") && !sheet.includes("Infinity"));
});

test("სამუშაო წიგნი: ქართული ფურცლის სახელი და ფილტრის სახელი", () => {
  const workbook = unzip(buildXlsx(SAMPLE)).get("xl/workbook.xml")!;
  assert.ok(workbook.includes('<sheet name="შეკვეთები" sheetId="1" r:id="rId1"/>'));
  assert.ok(workbook.includes("'შეკვეთები'!$A$1:$C$3"));
});

test("ბეჭდვა: A4, ჰორიზონტალურად, სიგანეში ერთ გვერდზე, სათაური ყოველ გვერდზე", () => {
  const files = unzip(buildXlsx(SAMPLE));
  const sheet = files.get("xl/worksheets/sheet1.xml")!;
  assert.ok(sheet.includes('<pageSetUpPr fitToPage="1"/>'));
  assert.ok(sheet.includes('<printOptions gridLines="1"/>'), "ქაღალდზე ბადის ხაზები ჩანს");
  assert.ok(sheet.includes('paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"'));
  assert.ok(files.get("xl/workbook.xml")!.includes("_xlnm.Print_Titles\" localSheetId=\"0\">'შეკვეთები'!$1:$1"));
});

test("ცარიელი ცხრილი: მხოლოდ სათაური, ფაილი მაინც ვალიდურია", () => {
  const files = unzip(buildXlsx({ ...SAMPLE, rows: [] }));
  assert.ok(files.get("xl/worksheets/sheet1.xml")!.includes('<dimension ref="A1:C1"/>'));
});

test("ერთი შიგთავსი — ერთი და იგივე ბაიტები", () => {
  assert.deepEqual(buildXlsx(SAMPLE), buildXlsx(SAMPLE));
});
