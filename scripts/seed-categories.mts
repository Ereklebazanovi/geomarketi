/**
 * 19 კატეგორიის seed.
 *
 * გაშვება:
 *   npm run seed:categories            — არსებულებს არ ეხება
 *   npm run seed:categories -- --force — არსებულებსაც გადააწერს
 *
 * კატეგორიების სტრუქტურას ჩვენ ვქმნით, კლიენტი პროდუქციას ავსებს.
 * დოკუმენტის ID = საწყისი slug, ანუ ხელახალი გაშვება დუბლიკატს არ წარმოქმნის.
 *
 * ⚠ purchaseMode კატეგორიაზეა და არა პროდუქტზე:
 *   "cart"  → ონლაინ ყიდვა (ეტაპი II-ზე კალათა)
 *   "quote" → ინდივიდუალური ფასი, მხოლოდ "მოითხოვე შეთავაზება"
 */

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { georgianToSlug } from "../lib/slugify.ts";
import type { Category, PurchaseMode } from "../types/index.ts";

type SeedCategory = {
  ka: string;
  en: string;
  ru: string;
  purchaseMode: PurchaseMode;
  /**
   * მსხვილგაბარიტიანი — მიწოდებას ოპერატორი ათანხმებს თბილისშიც.
   *
   * ⚠ აქ მხოლოდ **საწყისი** მნიშვნელობაა და ის `--force`-ზე არ ახლდება
   * (იხ. ქვემოთ): ნიშანი პანელის ჩამრთველია და ადამიანის არჩევანი
   * სკრიპტის ნაგულისხმევს არ უნდა დაემსხვრიოს.
   *
   * სია `content/legal.ts` §1-იდან მოდის: მაცივარი, სარეცხი მანქანა,
   * ავეჯი, აუზი.
   */
  isBulky?: boolean;
};

const CATEGORIES: SeedCategory[] = [
  // ── ონლაინ ყიდვა ──
  { ka: "მობილური ტელეფონები", en: "Mobile phones", ru: "Мобильные телефоны", purchaseMode: "cart" },
  { ka: "კომპიუტერები", en: "Computers", ru: "Компьютеры", purchaseMode: "cart" },
  { ka: "ტელევიზორები", en: "TVs", ru: "Телевизоры", purchaseMode: "cart" },
  { ka: "სარეცხი მანქანები", en: "Washing machines", ru: "Стиральные машины", purchaseMode: "cart", isBulky: true },
  { ka: "გათბობა და გაგრილება", en: "Heating and cooling", ru: "Отопление и охлаждение", purchaseMode: "cart", isBulky: true },
  { ka: "წვრილი ტექნიკა", en: "Small appliances", ru: "Мелкая техника", purchaseMode: "cart" },
  { ka: "სამზარეულოს ტექნიკა", en: "Kitchen appliances", ru: "Кухонная техника", purchaseMode: "cart" },
  { ka: "საყოფაცხოვრებო", en: "Household appliances", ru: "Бытовая техника", purchaseMode: "cart", isBulky: true },
  { ka: "ბაღი და ეზოს ინვენტარი", en: "Garden and yard", ru: "Сад и двор", purchaseMode: "cart" },
  { ka: "საბავშვო", en: "Kids", ru: "Детские товары", purchaseMode: "cart" },
  { ka: "შენი ავტო", en: "Car accessories", ru: "Автотовары", purchaseMode: "cart" },
  { ka: "აგრო ხელსაწყოები", en: "Agro tools", ru: "Агроинструменты", purchaseMode: "cart" },
  { ka: "თავის მოვლა", en: "Personal care", ru: "Уход за собой", purchaseMode: "cart" },
  { ka: "სხვადასხვა", en: "Other", ru: "Разное", purchaseMode: "cart" },

  // ── შეთავაზების მოთხოვნა ──
  { ka: "კოტეჯები", en: "Cottages", ru: "Коттеджи", purchaseMode: "quote", isBulky: true },
  { ka: "აუზები", en: "Swimming pools", ru: "Бассейны", purchaseMode: "quote", isBulky: true },
  { ka: "ინდუსტრიული დანადგარები", en: "Industrial equipment", ru: "Промышленное оборудование", purchaseMode: "quote", isBulky: true },
  { ka: "ავეჯი", en: "Furniture", ru: "Мебель", purchaseMode: "quote", isBulky: true },
  { ka: "აგრო ტექნიკა", en: "Agricultural machinery", ru: "Сельхозтехника", purchaseMode: "quote", isBulky: true },
];

function initAdmin() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      "❌ Firebase Admin-ის ცვლადები აკლია.\n" +
        "   გაუშვი ასე:  node --env-file=.env.local scripts/seed-categories.ts",
    );
    process.exit(1);
  }

  if (!getApps().length) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
  return getFirestore();
}

async function main() {
  const force = process.argv.includes("--force");
  const db = initAdmin();
  const col = db.collection("categories");

  let created = 0;
  let skipped = 0;
  let updated = 0;

  for (const [index, cat] of CATEGORIES.entries()) {
    const slug = georgianToSlug(cat.ka);
    const ref = col.doc(slug);
    const snap = await ref.get();

    if (snap.exists && !force) {
      skipped++;
      continue;
    }

    // id დოკუმენტის გასაღებია, ამიტომ ჩანაწერში აღარ ვინახავთ
    const data: Omit<Category, "id"> = {
      slug,
      name: { ka: cat.ka, en: cat.en, ru: cat.ru },
      description: { ka: "", en: "", ru: "" },
      imageUrl: "",
      // 10-იანი ბიჯი, რომ კლიენტმა კატეგორია შუაში ჩასვას ყველაფრის გადანომვრის გარეშე
      priority: (index + 1) * 10,
      purchaseMode: cat.purchaseMode,
      isActive: true,
      isBulky: cat.isBulky === true,
    };

    if (snap.exists) {
      /*
        ხელით შევსებულ ფოტოსა და აღწერას არ ვშლით — მხოლოდ სტრუქტურას ვაახლებთ.

        ⚠ `isBulky` აქ განზრახ **არ არის**: ის პანელის ჩამრთველია და
        ჩვენი ნაგულისხმევი ადამიანის არჩევანს არ უნდა გადააწეროს.
        ახალი დოკუმენტი მას ზემოთ იღებს, არსებული კი ისე რჩება,
        როგორც ადმინმა დატოვა.
      */
      await ref.set(
        {
          slug: data.slug,
          name: data.name,
          priority: data.priority,
          purchaseMode: data.purchaseMode,
          isActive: data.isActive,
        },
        { merge: true },
      );
      updated++;
    } else {
      await ref.set(data);
      created++;
    }

    console.log(`  ${snap.exists ? "↻" : "+"} ${slug.padEnd(28)} ${cat.purchaseMode}`);
  }

  console.log(
    `\n✓ კატეგორიები: ${created} შეიქმნა, ${updated} განახლდა, ${skipped} გამოტოვდა (სულ ${CATEGORIES.length})`,
  );
  if (skipped > 0) {
    console.log("  არსებულების გადასაწერად: npm run seed:categories -- --force");
  }
}

main().catch((err) => {
  console.error("❌ seed ჩავარდა:", err);
  process.exit(1);
});
