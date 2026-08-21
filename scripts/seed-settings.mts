/**
 * საიტის საწყისი პარამეტრები, settings/general და settings/home.
 *
 * გაშვება:  npm run seed:settings
 *
 * მნიშვნელობები კლიენტის ბრიფიდანაა. რაც არ ვიცით (ტელეფონები, სოც. ქსელები),
 * ცარიელი რჩება და UI შესაბამის ბლოკს მალავს, §10.9: ფუთერში "undefined"
 * ან გატეხილი მისამართი არ უნდა გამოჩნდეს.
 *
 * არსებულ ჩანაწერს არ გადააწერს (თუ --force არ მიეთითა): კლიენტმა შეიძლება
 * ადმინკიდან უკვე შეასწოროს.
 */

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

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

const GENERAL = {
  phonePrimary: "",
  phoneWhatsapp: "",
  phoneViber: "",
  /*
    ⚠ დროებით სატესტო მისამართია. ფაუნდერის ნამდვილი ყუთია
    Servisgeomart@gmail.com და გაშვებამდე უნდა დაბრუნდეს — თორემ
    კლიენტის ყველა მოთხოვნა დეველოპერის ფოსტაზე დაგროვდება და ამას
    ვერავინ შეამჩნევს.

    ორივე ადგილას იცვლება: აქ და მართვის პანელში (პარამეტრები → ელფოსტა).
    იხ. docs/status.md, "გაშვებამდე აუცილებელი".
  */
  // email: "Servisgeomart@gmail.com",  ← ფაუნდერი, გაშვებამდე დასაბრუნებელი
  email: "ebazanovi@gmail.com",
  address: {
    ka: "ქარელის რაიონი, დაბა აგარა",
    en: "Agara, Kareli district, Georgia",
    ru: "Агара, Карельский район, Грузия",
  },
  workingHours: {
    ka: "ორშ-შაბ, 10:00-19:00",
    en: "Mon-Sat, 10:00-19:00",
    ru: "Пн-Сб, 10:00-19:00",
  },
  footerDescription: {
    ka: "საყოფაცხოვრებო და ციფრული ტექნიკის ონლაინ მაღაზია. ფართო არჩევანი, გარანტია და მიწოდება საქართველოს მასშტაბით.",
    en: "Online store for home and digital appliances. Wide selection, warranty and delivery across Georgia.",
    ru: "Интернет-магазин бытовой и цифровой техники. Широкий выбор, гарантия и доставка по всей Грузии.",
  },
  facebook: "",
  instagram: "",
  tiktok: "",
  youtube: "",
  // იურიდიული რეკვიზიტები, ბანკის განაცხადისთვის საიტზე უნდა ჩანდეს
  legalName: {
    ka: "შპს გეო გრუპი",
    en: "Geo Group LLC",
    ru: 'ООО "Гео Групи"',
  },
  legalId: "440891670",
};

const HOME = {
  heroTitle: {
    ka: "ტექნიკა, რომელიც სახლს ამარტივებს",
    en: "Appliances that make home life easier",
    ru: "Техника, которая упрощает быт",
  },
  heroSubtitle: {
    ka: "საყოფაცხოვრებო და ციფრული ტექნიკის ფართო არჩევანი, გარანტიით და მიწოდებით.",
    en: "A wide range of home and digital appliances, with warranty and delivery.",
    ru: "Широкий выбор бытовой и цифровой техники, с гарантией и доставкой.",
  },
  heroCtaLabel: { ka: "კატალოგის ნახვა", en: "Browse catalog", ru: "Смотреть каталог" },
  heroCtaHref: "/catalog",
  heroImageUrl: "",
  featuredProductIds: [],
};

async function main() {
  const force = process.argv.includes("--force");
  const db = init();

  for (const [id, data] of [
    ["general", GENERAL],
    ["home", HOME],
  ] as const) {
    const ref = db.collection("settings").doc(id);
    const snap = await ref.get();

    if (snap.exists && !force) {
      console.log(`  = settings/${id} უკვე არსებობს, გამოტოვდა`);
      continue;
    }

    await ref.set(data, { merge: true });
    console.log(`  ${snap.exists ? "↻" : "+"} settings/${id}`);
  }

  console.log("\n✓ პარამეტრები მზადაა. ტელეფონები ადმინკიდან შეივსება.\n");
}

main().catch((err) => {
  console.error("❌ ვერ შესრულდა:", err);
  process.exit(1);
});
