/**
 * ძებნის შემოწმება ცოცხალ კატალოგზე.
 *
 *   npm run check:search
 *
 * ⚠ რატომ არსებობს: ძებნის წესები (ტრანსლიტერაცია, სინონიმები, ფუძეზე
 * დაყვანა) ერთმანეთზეა გადაჯაჭვული და ჩუმად ირღვევა. სინონიმის დამატება ან
 * დაბოლოების სიის შეცვლა შეიძლება სხვა მოთხოვნას გააფუჭოს და ამას ვერავინ
 * შეამჩნევს, სანამ მომხმარებელი არ იჩივლებს.
 *
 * უარყოფითი შემთხვევებიც შედის: ძებნა, რომელიც ყველაფერს პოულობს,
 * ისეთივე უსარგებლოა, როგორც ის, რომელიც არაფერს.
 */

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { buildHaystack, matchesQuery } from "../lib/search.ts";

function init() {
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

/**
 * [მოთხოვნა, რა უნდა მოიძებნოს, მაქსიმალური რაოდენობა]
 *
 * ⚠ ზედა ზღვარი აუცილებელია. ჯერ მხოლოდ იმას ვამოწმებდი, სასურველი
 * პროდუქტი შედეგებშია თუ არა — და ტესტი მწვანე იყო მაშინაც, როცა
 * "ტელევიზორი" 78-დან 31 პროდუქტს აბრუნებდა, პირველ ადგილას ტრაქტორით.
 * ძებნა, რომელიც ყველაფერს პოულობს, ისეთივე უსარგებლოა, როგორც ის,
 * რომელიც არაფერს.
 */
const CASES: Array<[query: string, expectBrandOrWord: string, maxHits?: number]> = [
  ["samsung", "Samsung", 10],
  ["სამსუნგი", "Samsung", 10],
  ["iphone", "Apple", 6],
  ["აიფონი", "Apple", 6],
  ["მაცივარი", "Beko", 6],
  ["fridge", "Beko", 6],
  ["холодильник", "Beko", 6],
  ["ტელევიზორი", "LG", 10],
  ["ტელევიზორები", "LG", 10],
  ["tv", "LG", 10],
  ["ლეპტოპი", "Apple", 12],
  ["notebook", "Lenovo", 12],
  ["მტვერსასრუტი", "Philips", 6],
  ["vacuum", "Dyson", 6],
  ["ყავა", "Nespresso", 4],
  ["კონდიციონერი", "Gree", 6],
  ["сарецхи", ""],
  ["აბრაკადაბრა", ""],
];

async function main() {
  const db = init();
  const [products, categories] = await Promise.all([
    db.collection("products").where("isActive", "==", true).get(),
    db.collection("categories").get(),
  ]);

  const categoryName = new Map(categories.docs.map((d) => [d.id, d.data().name?.ka ?? ""]));

  const rows = products.docs.map((d) => {
    const x = d.data();
    return {
      brand: x.brand ?? "",
      title: x.title?.ka ?? "",
      haystack: buildHaystack([
        x.title?.ka,
        x.title?.en,
        x.title?.ru,
        x.description?.ka,
        x.brand,
        x.sku,
        categoryName.get(x.categoryId),
      ]),
    };
  });

  console.log(`\nძებნის შემოწმება ${rows.length} პროდუქტზე:\n`);

  let failures = 0;
  for (const [query, expected, maxHits] of CASES) {
    const hits = rows.filter((r) => matchesQuery(r.haystack, query));
    const found =
      expected === ""
        ? hits.length === 0
        : hits.some((h) => h.brand === expected || h.title.includes(expected));
    const withinLimit = maxHits === undefined || hits.length <= maxHits;
    const ok = found && withinLimit;

    if (!ok) failures++;
    const limitNote = withinLimit ? "" : `  ← ზედმეტად ბევრი (ზღვარი ${maxHits})`;
    const detail =
      expected === ""
        ? `${hits.length} შედეგი`
        : `${hits.length} შედეგი${hits[0] ? `, პირველი: ${hits[0].brand || hits[0].title}` : ""}${limitNote}`;
    console.log(`  ${ok ? "✓" : "✗"} ${query.padEnd(18)} ${detail}`);
  }

  if (failures === 0) {
    console.log("\n✓ ძებნა სწორად მუშაობს.\n");
  } else {
    console.log(`\n✗ ${failures} შემოწმება ჩავარდა.\n`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("❌ ვერ შესრულდა:", err);
  process.exit(1);
});
