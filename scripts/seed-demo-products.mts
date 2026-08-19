/**
 * სატესტო პროდუქტები, მხოლოდ დიზაინის შესაფასებლად.
 *
 *   npm run seed:demo             დაამატებს
 *   npm run seed:demo -- --remove წაშლის ყველას
 *
 * ⚠ ფოტოები Cloudinary-ს საჯარო demo ანგარიშიდანაა და არა ნამდვილი პროდუქტები.
 * გაშვებამდე ეს ჩანაწერები აუცილებლად უნდა წაიშალოს.
 * ყველა ჩანაწერს id იწყება "demo-"-თი, ანუ ერთი ბრძანებით სუფთავდება.
 */

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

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

const IMG = (id: string) => `https://res.cloudinary.com/demo/image/upload/${id}.jpg`;

const DEMO = [
  {
    id: "demo-saretskhi-manqana-samsung",
    categoryId: "saretskhi-mankanebi",
    title: {
      ka: "სარეცხი მანქანა Samsung WW70AG4",
      en: "Samsung WW70AG4 washing machine",
      ru: "Стиральная машина Samsung WW70AG4",
    },
    brand: "Samsung",
    sku: "WW70AG4",
    price: 1299,
    oldPrice: 1749,
    images: [IMG("sample"), IMG("woman-blackdress")],
    specs: [
      { key: { ka: "მოცულობა", en: "Capacity", ru: "Объём" }, value: { ka: "7 კგ", en: "7 kg", ru: "7 кг" } },
      { key: { ka: "ბრუნვა", en: "Spin", ru: "Отжим" }, value: { ka: "1200 ბრ/წთ", en: "1200 rpm", ru: "1200 об/мин" } },
    ],
  },
  {
    id: "demo-televizori-lg-55",
    categoryId: "televizorebi",
    title: {
      ka: "ტელევიზორი LG 55UR78 4K UHD",
      en: "LG 55UR78 4K UHD TV",
      ru: "Телевизор LG 55UR78 4K UHD",
    },
    brand: "LG",
    sku: "55UR78",
    price: 1890,
    oldPrice: null,
    images: [IMG("landscapes/architecture-signs")],
    specs: [
      { key: { ka: "დიაგონალი", en: "Screen size", ru: "Диагональ" }, value: { ka: '55"', en: '55"', ru: '55"' } },
    ],
  },
  {
    id: "demo-macivari-beko",
    categoryId: "saqofatskhovrebo",
    title: {
      ka: "მაცივარი Beko RCNA406E35ZXB",
      en: "Beko RCNA406E35ZXB fridge",
      ru: "Холодильник Beko RCNA406E35ZXB",
    },
    brand: "Beko",
    sku: "RCNA406",
    price: 2450,
    oldPrice: 2790,
    images: [IMG("food/spices")],
    specs: [],
  },
  {
    id: "demo-mtversasruti-philips",
    categoryId: "tsvrili-teknika",
    title: {
      ka: "მტვერსასრუტი Philips XB2125",
      en: "Philips XB2125 vacuum cleaner",
      ru: "Пылесос Philips XB2125",
    },
    brand: "Philips",
    sku: "XB2125",
    price: 389,
    oldPrice: null,
    images: [IMG("balloons")],
    specs: [],
  },
  {
    id: "demo-auzi-karkasuli",
    categoryId: "auzebi",
    title: {
      ka: "კარკასული აუზი 4.5 x 2.2 მ",
      en: "Frame pool 4.5 x 2.2 m",
      ru: "Каркасный бассейн 4.5 x 2.2 м",
    },
    brand: "",
    sku: "",
    price: null,
    oldPrice: null,
    isNegotiable: true,
    images: [IMG("sea-turtle")],
    specs: [],
  },
];

async function main() {
  const db = init();
  const remove = process.argv.includes("--remove");

  if (remove) {
    const snap = await db.collection("products").get();
    let n = 0;
    for (const d of snap.docs) {
      if (d.id.startsWith("demo-")) {
        await d.ref.delete();
        n++;
      }
    }
    console.log(`\n✓ წაიშალა ${n} სატესტო პროდუქტი\n`);
    return;
  }

  for (const item of DEMO) {
    const { id, ...rest } = item;
    await db.collection("products").doc(id).set({
      slug: id,
      description: {
        ka: "სატესტო ჩანაწერი დიზაინის შესაფასებლად. გაშვებამდე წაიშლება.",
        en: "Demo record for design review. Remove before launch.",
        ru: "Демо-запись для оценки дизайна. Удалить перед запуском.",
      },
      isNegotiable: false,
      inStock: true,
      isActive: true,
      youtubeUrl: "",
      ...rest,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    console.log(`  + ${id}`);
  }

  console.log(
    `\n✓ ${DEMO.length} სატესტო პროდუქტი დაემატა.\n` +
      "  წასაშლელად: npm run seed:demo -- --remove\n",
  );
}

main().catch((err) => {
  console.error("❌ ვერ შესრულდა:", err);
  process.exit(1);
});
