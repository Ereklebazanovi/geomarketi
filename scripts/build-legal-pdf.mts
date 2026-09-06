/**
 * იურიდიული დოკუმენტების PDF სამივე ენაზე.
 *
 * გაშვება:  npm run build:legal
 * შედეგი:   public/legal/geomarti-terms-{ka,en,ru}.pdf
 *
 * წყარო ერთია: `content/legal.ts`. ანუ PDF ვებგვერდის ტექსტს იმეორებს და
 * ხელით არსად დუბლირდება — თუ დოკუმენტი შეიცვალა, ეს სკრიპტი ხელახლა უნდა
 * გაეშვას და შედეგი commit-ში შევიდეს.
 *
 * ⚠ Vercel-ის build-ში განზრახ არ ერთვის. ორი მიზეზი: PDF-ს Firestore-იდან
 * რეკვიზიტები სჭირდება (გარემოს ცვლადები build-ზე), და `.mts`-ის გაშვება
 * Node-ის ვერსიაზეა დამოკიდებული. ლოკალურად გენერირებული ფაილი კი უბრალო
 * სტატიკაა, რომელსაც ვერაფერი გატეხავს.
 *
 * ⚠ ფონტები `assets/fonts/`-შია და ბრაუზერამდე არ მიდის. შერჩევა შემთხვევითი
 * არ არის: Noto Sans Georgian-ის Google-ის ქვესიმრავლეს ლარის ნიშანი (₾)
 * აკლია, სტატიკურ Bold-ს კი ციფრები. სრული ვარიაციული ფაილი ორივეს ფარავს.
 * რუსულისთვის Noto Sans გვჭირდება, რადგან ქართულ ფონტში კირილიცა არ არის.
 * ამიტომ სკრიპტი ყოველ ასოს წინასწარ ამოწმებს და ნაკლულობაზე ვარდება —
 * თორემ PDF-ში ცარიელი კვადრატები ჩუმად ჩაჯდებოდა.
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import { openSync as openFontSync, type Font } from "fontkit";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { LEGAL_DOCUMENTS, LEGAL_UPDATED_AT, type LegalDocument } from "../content/legal.ts";
import { strings } from "../lib/ui-strings.ts";
import { LOCALES, type Locale, type LocalizedString } from "../types/index.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FONTS = path.join(ROOT, "assets", "fonts");
const OUT_DIR = path.join(ROOT, "public", "legal");

/** დოკუმენტების თანმიმდევრობა PDF-ში: ჯერ ხელშეკრულება, მერე კონკრეტიკა. */
const ORDER: LegalDocument["slug"][] = ["terms", "delivery", "returns", "warranty", "privacy"];

const COLORS = {
  ink: "#051b31",
  body: "#1f2937",
  muted: "#6b7280",
  accent: "#fa660f",
  rule: "#d1d5db",
};

/** ლოკალიზებული ტექსტი სტრიქონად. lib/i18n.ts-ს აქ ვერ ვიყენებთ: ის `@/types`-ს იძახებს. */
function t(value: LocalizedString, locale: Locale): string {
  return value[locale]?.trim() || value.ka?.trim() || value.en?.trim() || "";
}

function initFirestore() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    console.error("❌ Firebase Admin-ის ცვლადები აკლია (.env.local)");
    process.exit(1);
  }
  if (!getApps().length) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
  return getFirestore();
}

type Requisites = {
  legalName: string;
  address: string;
  email: string;
  phone: string;
};

/** ერთი TTF-ის გახსნა. openSync კოლექციასაც აბრუნებს, ჩვენთან კი ყოველთვის ერთი ფონტია. */
function openFont(file: string): Font {
  return openFontSync(path.join(FONTS, file)) as Font;
}

/**
 * ფონტების შერჩევა ენაზე. სამივე Noto-ს ოჯახია, ანუ ერთმანეთს ჰგავს.
 *
 * ⚠ ქართულის ორი ფაილი ერთი ჭირვეულობის შედეგია:
 * - **ძირითადი ტექსტი** ვარიაციულ ფაილს ითხოვს, რადგან მხოლოდ იქ არის
 *   ლარის ნიშანი (₾) ლათინურთან და ციფრებთან ერთად
 * - **Bold** კი იმავე ვარიაციული ფაილიდან ვერ მოდის: `getVariation("Bold")`
 *   ჩაშენებისას fontkit-ი ვარდება (DataView-ს შეცდომა). ამიტომ სათაურებს
 *   ცალკე სტატიკური Bold ხატავს, რომელსაც ₾ აკლია — და არც სჭირდება,
 *   რადგან ₾ მხოლოდ ძირითად ტექსტშია. სწორედ ამიტომ მოწმდება ორი
 *   ნაკრები ცალ-ცალკე (იხ. assertCoverage-ის ორი გამოძახება).
 */
function fontsFor(locale: Locale): { regular: Font; bold: Font } {
  if (locale === "ka") {
    return { regular: openFont("NotoSansGeorgian-VF.ttf"), bold: openFont("NotoSansGeorgian-Bold.ttf") };
  }
  return { regular: openFont("NotoSans-Regular.ttf"), bold: openFont("NotoSans-Bold.ttf") };
}

/**
 * ყოველი სიმბოლო ფონტში უნდა იყოს. ეს შემოწმება იმიტომ არსებობს, რომ
 * აკლია-ს შედეგი PDF-ში ჩუმი ცარიელი კვადრატია და კორექტურამდე არ ჩანს.
 */
function assertCoverage(locale: Locale, text: string, font: Font) {
  const missing = new Set<string>();
  for (const ch of text) {
    if (ch === "\n" || ch === "\r" || ch === "\t") continue;
    if (!font.hasGlyphForCodePoint(ch.codePointAt(0)!)) missing.add(ch);
  }
  if (missing.size > 0) {
    console.error(
      `❌ ${locale}: ფონტს აკლია ${missing.size} სიმბოლო: ${[...missing].join(" ")}`,
    );
    process.exit(1);
  }
}

function buildPdf(locale: Locale, req: Requisites): Promise<Buffer> {
  const s = strings(locale);
  const { regular, bold } = fontsFor(locale);

  // ჩაშენებამდე: რომელი ასო რომელ ფონტში უნდა იყოს
  const boldText = [
    s.agreement.title,
    s.agreement.contents,
    s.legal.companyDetails,
    ...ORDER.flatMap((slug, i) => [
      `${i + 1}. ${t(LEGAL_DOCUMENTS[slug].title, locale)}`,
      ...LEGAL_DOCUMENTS[slug].sections.map((sec) => t(sec.heading, locale)),
    ]),
  ].join(" ");
  const regularText = [
    s.agreement.intro,
    s.legal.legalName,
    s.legal.address,
    s.legal.email,
    s.legal.phone,
    s.legal.updated,
    req.legalName,
    req.address,
    req.email,
    req.phone,
    LEGAL_UPDATED_AT,
    "Geo Marti · geomarti.ge 0123456789/",
    ...ORDER.flatMap((slug, i) => [
      `${i + 1}. ${t(LEGAL_DOCUMENTS[slug].title, locale)}`,
      t(LEGAL_DOCUMENTS[slug].intro, locale),
      ...LEGAL_DOCUMENTS[slug].sections.flatMap((sec) => sec.body.map((p) => t(p, locale))),
    ]),
  ].join(" ");
  assertCoverage(locale, regularText, regular);
  assertCoverage(locale, boldText, bold);

  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 56, bottom: 64, left: 56, right: 56 },
    bufferPages: true,
    info: {
      Title: `${s.agreement.title} | Geo Marti`,
      Author: req.legalName,
      Subject: `${s.legal.updated}: ${LEGAL_UPDATED_AT}`,
      Keywords: `geomarti.ge, ${LEGAL_UPDATED_AT}`,
    },
  });

  /*
    ⚠ pdfkit-ის ტიპებში მხოლოდ ბილიკი და Buffer წერია, კოდში კი ცხადად
    წერია `typeof src?.layout === "function"` — ანუ fontkit-ის ობიექტსაც
    იღებს. ვარიაციული Bold სხვაგვარად ვერ ჩაჯდებოდა.
  */
  doc.registerFont("body", regular as unknown as Buffer);
  doc.registerFont("bold", bold as unknown as Buffer);

  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  // ─── თავფურცლის სათაური ───
  const logo = path.join(ROOT, "public", "logo-horizontal.png");
  if (existsSync(logo)) {
    doc.image(logo, doc.page.margins.left, 44, { height: 30 });
    doc.moveDown(2.4);
  }

  doc.font("bold").fontSize(20).fillColor(COLORS.ink).text(s.agreement.title, { width });
  doc
    .font("body")
    .fontSize(10)
    .fillColor(COLORS.muted)
    .text(`${req.legalName} · geomarti.ge`, { width })
    .text(`${s.legal.updated}: ${LEGAL_UPDATED_AT}`, { width });

  doc.moveDown(0.8);
  doc
    .moveTo(doc.page.margins.left, doc.y)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y)
    .lineWidth(2)
    .strokeColor(COLORS.accent)
    .stroke();
  doc.moveDown(1);

  doc.font("body").fontSize(10.5).fillColor(COLORS.body).text(s.agreement.intro, { width, lineGap: 3 });
  doc.moveDown(1);

  // ─── სარჩევი ───
  doc.font("bold").fontSize(12).fillColor(COLORS.ink).text(s.agreement.contents, { width });
  doc.moveDown(0.4);
  doc.font("body").fontSize(10.5).fillColor(COLORS.body);
  ORDER.forEach((slug, i) => {
    doc.text(`${i + 1}. ${t(LEGAL_DOCUMENTS[slug].title, locale)}`, { width, indent: 10 });
  });

  // ─── დოკუმენტები ───
  ORDER.forEach((slug, i) => {
    const document = LEGAL_DOCUMENTS[slug];
    doc.addPage();

    doc
      .font("bold")
      .fontSize(15)
      .fillColor(COLORS.ink)
      .text(`${i + 1}. ${t(document.title, locale)}`, { width });
    doc.moveDown(0.4);
    doc
      .font("body")
      .fontSize(10.5)
      .fillColor(COLORS.body)
      .text(t(document.intro, locale), { width, lineGap: 3 });

    document.sections.forEach((section) => {
      doc.moveDown(0.9);
      doc.font("bold").fontSize(11.5).fillColor(COLORS.ink).text(t(section.heading, locale), { width });
      doc.moveDown(0.25);
      doc.font("body").fontSize(10.5).fillColor(COLORS.body);
      section.body.forEach((paragraph) => {
        const text = t(paragraph, locale);
        const bullet = text.startsWith("•");
        doc.text(text, { width: bullet ? width - 12 : width, indent: bullet ? 12 : 0, lineGap: 3 });
        doc.moveDown(0.3);
      });
    });
  });

  // ─── რეკვიზიტები ───
  doc.addPage();
  doc.font("bold").fontSize(13).fillColor(COLORS.ink).text(s.legal.companyDetails, { width });
  doc.moveDown(0.5);
  doc.font("body").fontSize(10.5).fillColor(COLORS.body);
  const rows: Array<[string, string]> = [
    [s.legal.legalName, req.legalName],
    [s.legal.address, req.address],
    [s.legal.email, req.email],
    [s.legal.phone, req.phone],
    [s.legal.updated, LEGAL_UPDATED_AT],
  ];
  rows.forEach(([label, value]) => {
    if (!value) return;
    doc.fillColor(COLORS.muted).text(`${label}:`, { continued: true });
    doc.fillColor(COLORS.body).text(` ${value}`);
    doc.moveDown(0.2);
  });

  /*
    ─── ფუთერი ყველა გვერდზე ───
    ⚠ ფუთერი ქვედა ველის მიღმა იხატება, pdfkit-ი კი ყოველ ტექსტს, რომელიც
    შიგთავსის არეში არ ეტევა, ახალ გვერდზე გადააქვს. შედეგად 9-გვერდიან
    დოკუმენტს 18 ცარიელი გვერდი დაემატა (თითო ფუთერის თითო `text` ერთს
    ქმნიდა). ამიტომ ხატვის დროს ქვედა ველი დროებით ნულდება და მერე ბრუნდება.
    `lineBreak: false` იმავე მიზნისთვისაა: გრძელი სტრიქონი ხაზს არ გადაიტანს.
  */
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;

    const y = doc.page.height - 44;
    doc
      .moveTo(doc.page.margins.left, y - 8)
      .lineTo(doc.page.width - doc.page.margins.right, y - 8)
      .lineWidth(0.5)
      .strokeColor(COLORS.rule)
      .stroke();
    doc
      .font("body")
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text("Geo Marti · geomarti.ge", doc.page.margins.left, y, {
        width: width / 2,
        lineBreak: false,
      })
      .text(`${i - range.start + 1} / ${range.count}`, doc.page.margins.left + width / 2, y, {
        width: width / 2,
        align: "right",
        lineBreak: false,
      });

    doc.page.margins.bottom = bottomMargin;
  }

  doc.end();
  return done;
}

async function main() {
  const db = initFirestore();
  const snap = await db.collection("settings").doc("general").get();
  const settings = snap.data() ?? {};

  mkdirSync(OUT_DIR, { recursive: true });

  const generated: Record<string, { file: string; bytes: number }> = {};

  for (const locale of LOCALES) {
    const s = strings(locale);
    const req: Requisites = {
      legalName: s.footer.legal,
      address: settings.address?.[locale] || settings.address?.ka || "",
      email: settings.email ?? "",
      phone: settings.phonePrimary ?? "",
    };

    const buffer = await buildPdf(locale, req);
    const file = `geomarti-terms-${locale}.pdf`;
    writeFileSync(path.join(OUT_DIR, file), buffer);
    generated[locale] = { file, bytes: buffer.length };
    console.log(`✓ ${file} — ${(buffer.length / 1024).toFixed(0)} KB`);
  }

  /*
    მანიფესტი გვერდისთვის: ის აჩვენებს იმ თარიღს, რომელიც ნამდვილად ჩაჯდა
    ფაილში. თუ ტექსტი შეიცვალა და სკრიპტი არ გაშვებულა, გვერდზე ძველი
    თარიღი გამოჩნდება — ანუ დავიწყება ჩუმად კი არა, თვალსაჩინოდ გამოჩნდება.
  */
  const manifest = `// გენერირებულია npm run build:legal-ით. ხელით ნუ შეცვლი.
export const LEGAL_PDF = ${JSON.stringify(
    {
      updatedAt: LEGAL_UPDATED_AT,
      generatedAt: new Date().toISOString().slice(0, 10),
      files: Object.fromEntries(LOCALES.map((l) => [l, `/legal/${generated[l].file}`])),
    },
    null,
    2,
  )} as const;
`;
  writeFileSync(path.join(ROOT, "content", "legal-pdf.ts"), manifest, "utf8");
  console.log(`✓ content/legal-pdf.ts — ვერსია ${LEGAL_UPDATED_AT}`);
}

main().catch((error) => {
  console.error("❌ PDF ვერ აიგო:", error);
  process.exit(1);
});
