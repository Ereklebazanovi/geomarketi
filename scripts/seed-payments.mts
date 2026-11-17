/**
 * `settings/payments` — გადახდის არხების კონფიგურაცია.
 *
 * გაშვება:
 *   npm run seed:payments             — მხოლოდ აჩვენებს, რას ჩაწერდა
 *   npm run seed:payments -- --write  — ნამდვილად ჩაწერს
 *   npm run seed:payments -- --write --enable-installment
 *
 * ⚠ ნაგულისხმევად არხები **გამორთულია**. ლიმიტების ჩაწერა და არხის ჩართვა
 * ორი სხვადასხვა გადაწყვეტილებაა: პირველი კონფიგურაციაა, მეორე კი ნიშნავს,
 * რომ ცოცხალ საიტზე მყიდველს განვადება შევთავაზეთ. ერთ ბრძანებაში მათი
 * გაერთიანება იმას ნიშნავდა, რომ არხი შემთხვევით ჩაირთვებოდა.
 *
 * ⚠ ეს სკრიპტი **პროდაქშენ ბაზაში წერს**. `--write`-ის გარეშე არაფერი
 * იცვლება.
 *
 * ლიმიტების წყარო: თინათინ კაპანაძე (კრედო ბანკი), 2026-09-17 — „100-12 000".
 *
 * ⚠ ზედა ზღვარი მოხსნილია (2026-11-17, `maxAmount: 0`). კლიენტს 23 000 ₾-იან
 * ნივთზე უნდოდა განვადება, საიტი კი 12 000-ზე ძვირ ნივთზე კრედოს ღილაკს
 * მალავდა და შეკვეთა არ იქმნებოდა. კრედოს ოფიცერი დიდ თანხებს
 * გამონაკლისის წესით განიხილავს, ამიტომ ზედა ზღვარს ახლა ბანკი წყვეტს.
 * აქ 12000 რომ დარჩენილიყო, `--write` ცოცხალ ბაზაში ლიმიტს ჩუმად აღადგენდა.
 */

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const write = process.argv.includes("--write");
const enableInstallment = process.argv.includes("--enable-installment");
const enableCash = process.argv.includes("--enable-cash");

/**
 * ⚠ ციფრები ბანკის ოფიციალური პასუხიდან. კოდში hardcoded არსად არის —
 * აპლიკაცია მათ მხოლოდ ამ დოკუმენტიდან კითხულობს (`mapPaymentSettings`),
 * ანუ ბანკის პირობების შეცვლისას დეპლოი არ დაგვჭირდება.
 */
const PAYMENTS = {
  methods: {
    card: false,
    cash_on_delivery: enableCash,
    installment: enableInstallment,
  },
  providers: {
    credo: {
      enabled: enableInstallment,
      minAmount: 100,
      /** 0 = ზედა ზღვარი არ არის (`credoProvider.supports`) */
      maxAmount: 0,
      monthsFrom: 4,
      monthsTo: 24,
      feeRate: 0.03,
    },
  },
  /** რამდენ საათს უჭირავს დაუდასტურებელი შეკვეთა მარაგს */
  stockReservationHours: 24,
};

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
  return { db: getFirestore(), projectId };
}

async function main() {
  const { db, projectId } = init();

  console.log(`\nპროექტი: ${projectId}`);
  console.log("settings/payments — ჩასაწერი მნიშვნელობები:\n");
  console.log(JSON.stringify(PAYMENTS, null, 2));

  const current = await db.collection("settings").doc("payments").get();
  console.log(`\nამჟამინდელი მდგომარეობა: ${current.exists ? "დოკუმენტი არსებობს" : "დოკუმენტი არ არსებობს"}`);
  if (current.exists) console.log(JSON.stringify(current.data(), null, 2));

  if (!write) {
    console.log("\n⏸  მშრალი გაშვება — ბაზაში არაფერი შეცვლილა.");
    console.log("   ჩასაწერად:  npm run seed:payments -- --write");
    console.log("   განვადების ჩასართავად დამატებით:  --enable-installment\n");
    return;
  }

  await db.collection("settings").doc("payments").set(PAYMENTS);

  console.log("\n✓ settings/payments ჩაიწერა.");
  if (enableInstallment) {
    console.log("  ⚠ განვადება ჩართულია — ცოცხალ საიტზე checkout-ზე გამოჩნდება.");
    console.log("    გახსოვდეს: კალათა მუშაობს მხოლოდ `cart` რეჟიმის კატეგორიებზე.");
  } else {
    console.log("  ℹ ყველა არხი გამორთულია. ჩასართავად: --enable-installment / --enable-cash");
  }
  console.log("");
}

main().catch((err) => {
  console.error("\n❌ ვერ შესრულდა:", err);
  process.exit(1);
});
