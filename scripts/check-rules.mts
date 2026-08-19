/**
 * Firestore-ის წესების შემოწმება "გარედან".
 *
 * გაშვება:  npm run check:rules
 *
 * კლიენტის SDK-ით, ავთენტიფიკაციის გარეშე ვცდილობთ იმას, რაც ანონიმურ
 * ვიზიტორს შეუძლია — და იმასაც, რაც არ უნდა შეეძლოს. თუ რომელიმე "უნდა
 * ჩავარდეს" ტესტი გაივლის, ესე იგი წესები არ არის გამოქვეყნებული და ბაზა ღიაა.
 */

import { initializeApp } from "firebase/app";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

const app = initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
});

const db = getFirestore(app);

let failures = 0;

async function expect(
  name: string,
  shouldSucceed: boolean,
  action: () => Promise<unknown>,
): Promise<void> {
  let ok: boolean;
  let detail = "";
  try {
    await action();
    ok = true;
  } catch (err) {
    ok = false;
    detail = err instanceof Error ? err.message.split("\n")[0] : String(err);
  }

  const passed = ok === shouldSucceed;
  if (!passed) failures++;

  /*
    ⚠ "ჩავარდა" ჯერ არ ნიშნავს, რომ წესებმა დაბლოკა.
    მაგ. `__name__` ფორმის დოკუმენტის ID-ს Firestore თავად უარყოფს
    (INVALID_ARGUMENT) — ასეთი შედეგი წესებზე არაფერს ამბობს და
    ცრუ დადებით პასუხს იძლევა. ამიტომ permission-denied-ს ცხადად ვამოწმებთ.
  */
  const blockedByRules = !ok && /permission|insufficient/i.test(detail);
  const misleading = !shouldSucceed && !ok && !blockedByRules;
  if (misleading) failures++;

  const mark = misleading ? "?" : passed ? "✓" : "✗";
  const expectation = shouldSucceed ? "უნდა გაიაროს" : "წესებმა უნდა დაბლოკოს";
  const note = misleading
    ? `  → სხვა შეცდომა, არა წესები: ${detail}`
    : passed
      ? ""
      : `  → ${detail}`;
  console.log(`  ${mark} ${name.padEnd(46)} (${expectation})${note}`);
}

async function main() {
  console.log("\nანონიმური ვიზიტორის უფლებები:\n");

  await expect("categories წაკითხვა", true, () => getDocs(collection(db, "categories")));
  await expect("products წაკითხვა", true, () => getDocs(collection(db, "products")));

  await expect("categories-ში ჩაწერა", false, () =>
    setDoc(doc(db, "categories", "zz-rules-check"), { name: { ka: "hack", en: "", ru: "" } }),
  );
  await expect("products-ში ჩაწერა", false, () =>
    setDoc(doc(db, "products", "zz-rules-check"), { title: { ka: "hack", en: "", ru: "" } }),
  );
  await expect("admins-ში ჩაწერა", false, () =>
    setDoc(doc(db, "admins", "zz-rules-check"), { email: "hack@example.com" }),
  );
  await expect("leads წაკითხვა (პერსონალური მონაცემები)", false, () =>
    getDocs(collection(db, "leads")),
  );
  await expect("orders წაკითხვა", false, () => getDocs(collection(db, "orders")));

  // ლიდის შექმნა ანონიმურად უნდა შეიძლებოდეს — ეს "მოითხოვე შეთავაზება" ფორმაა
  let leadId: string | null = null;
  await expect("ლიდის შექმნა (სწორი ველებით)", true, async () => {
    const ref = await addDoc(collection(db, "leads"), {
      name: "წესების ტესტი",
      phone: "+995500000000",
      productId: "__test__",
      productTitle: "ტესტი",
      status: "new",
      createdAt: serverTimestamp(),
    });
    leadId = ref.id;
  });

  await expect("ლიდის შექმნა status: done-ით", false, () =>
    addDoc(collection(db, "leads"), {
      name: "ტესტი",
      phone: "+995500000000",
      productId: "__test__",
      status: "done",
      createdAt: serverTimestamp(),
    }),
  );

  if (leadId) {
    // ანონიმური წაშლა უნდა ჩავარდეს — ესეც შემოწმებაა
    await expect("სატესტო ლიდის წაშლა ანონიმურად", false, () =>
      deleteDoc(doc(db, "leads", leadId as string)),
    );
    console.log(
      `\n  ℹ სატესტო ლიდი დარჩა ბაზაში (id: ${leadId}) — წაშალე ადმინკიდან "მოთხოვნები"-ში.`,
    );
  }

  if (failures === 0) {
    console.log("\n✓ ყველა შემოწმება გავიდა — წესები სწორად მუშაობს.\n");
  } else {
    console.log(`\n✗ ${failures} შემოწმება ჩავარდა — firestore.rules გამოქვეყნებული არ არის.\n`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("შემოწმება ვერ შესრულდა:", err);
  process.exit(1);
});
