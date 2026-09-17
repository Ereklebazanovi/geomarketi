/**
 * ლოკალური ემულატორის შევსება — checkout-ის ნაკადის ცოცხალი შემოწმებისთვის.
 *
 * გაშვება:
 *   1. npx firebase emulators:start --project demo-geomarti --only firestore
 *   2. FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run seed:emulator
 *   3. შექმენი `.env.development.local` ერთი ხაზით:
 *        FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
 *   4. npm run dev   (ხელახლა გაშვება აუცილებელია)
 *   5. ბოლოს წაშალე `.env.development.local`
 *
 * ⚠ მე-3 ნაბიჯი შემთხვევითი არ არის: `next dev`-ს ცვლადი უკვე გაშვებულ
 * პროცესში ვერ გადასცემ და env-ფაილის ცვლილებასაც ვერ ამჩნევს. ცვლადი
 * ან ფაილში უნდა იყოს გაშვებამდე, ან პროცესის გარემოში — და სერვერი
 * ხელახლა უნდა აიწიოს.
 *
 * ⚠ მე-5 ნაბიჯი დავიწყებადია და საშიში: დარჩენილი ფაილი ჩვეულებრივ
 * `npm run dev`-საც არარსებულ ემულატორზე გაუშვებს.
 *
 * ⚠ ეს სკრიპტი **მხოლოდ ემულატორზე** მუშაობს: თუ `FIRESTORE_EMULATOR_HOST`
 * არ არის მითითებული, ის ჩერდება. ცოცხალ ბაზაში სატესტო კატეგორიისა და
 * პროდუქტის ჩაწერა კატალოგს გააფუჭებდა.
 *
 * ⚠ `installment` განზრახ **გამორთულია**. მისი ჩართვა ნიშნავს, რომ
 * შეკვეთის გაფორმებისას კოდი კრედოს ცოცხალ API-ს დაუკავშირდება —
 * ლოკალური ტესტისთვის ეს ზედმეტია და მერჩანტის კაბინეტს ანაგვიანებს.
 */

import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) {
  console.error("❌ FIRESTORE_EMULATOR_HOST არ არის მითითებული — ცოცხალ ბაზას არ ვეხებით.");
  process.exit(1);
}

/*
  ⚠ ემულატორი მონაცემს **პროექტის მიხედვით** ინახავს. dev სერვერი
  `FIREBASE_PROJECT_ID`-ით ინიციალიზდება (`lib/firebase-admin.ts`), ამიტომ
  თესლიც იმავე პროექტში უნდა ჩაიწეროს — თორემ ემულატორი გაეშვება, ყველა
  მოთხოვნა ლოკალურად წავა და ბაზა მაინც ცარიელი იქნება.
*/
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID?.trim() || "demo-geomarti";
if (!getApps().length) initializeApp({ projectId: PROJECT_ID });
const db = getFirestore();

await db.collection("settings").doc("payments").set({
  methods: { card: false, cash_on_delivery: true, installment: false },
  providers: {
    credo: {
      enabled: false,
      minAmount: 100,
      maxAmount: 12000,
      monthsFrom: 4,
      monthsTo: 24,
      feeRate: 0.03,
    },
  },
  stockReservationHours: 24,
});

await db.collection("settings").doc("general").set({
  email: "test@example.com",
  phonePrimary: "+995555000000",
});

await db.collection("categories").doc("teknika").set({
  slug: "teknika",
  name: { ka: "ტექნიკა", en: "Tech", ru: "Техника" },
  purchaseMode: "cart",
  isActive: true,
  priority: 1,
  imageUrl: "",
});

await db.collection("products").doc("sademo-macivari").set({
  slug: "sademo-macivari",
  sku: "DEMO-1",
  categoryId: "teknika",
  title: { ka: "სადემონსტრაციო მაცივარი", en: "Demo fridge", ru: "Демо холодильник" },
  description: { ka: "", en: "", ru: "" },
  price: 60,
  stockQty: 5,
  isActive: true,
  isNegotiable: false,
  inStock: true,
  images: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
});

console.log(`✓ ემულატორი შევსებულია (${host})`);
console.log("  settings/payments: მხოლოდ cash_on_delivery ჩართული");
console.log("  პროდუქტი: sademo-macivari, 60 ₾, მარაგში 5");
