/**
 * კატეგორიების და hero-ს ფოტოები.
 *
 *   npm run seed:images          — მხოლოდ ცარიელებს შეავსებს
 *   npm run seed:images -- --force — ყველას გადააწერს
 *
 * ფოტოები Unsplash-იდანაა (ლიცენზია კომერციულ გამოყენებას უშვებს,
 * მითითება სავალდებულო არ არის) და ატვირთვისას გადადის **ჩვენს Cloudinary-ში**.
 *
 * რატომ ატვირთვა და არა პირდაპირი ბმული:
 *   - გარე დომენზე დამოკიდებულება ქრება (ბმული დღეს მუშაობს, ხვალ — არა)
 *   - f_auto/q_auto/w_ ტრანსფორმაციები მხოლოდ ჩვენს ანგარიშზე მუშაობს
 *   - კლიენტს ადმინკიდან ჩანაცვლება ერთი ღილაკით შეუძლია
 *
 * ⚠ ესენი დროებითი, ილუსტრაციული ფოტოებია. საბოლოო ვერსიაში
 * კლიენტის ნამდვილი პროდუქციის ფოტოებით უნდა ჩანაცვლდეს.
 */

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

/** კატეგორიის slug → Unsplash-ის ფოტოს იდენტიფიკატორი */
const CATEGORY_PHOTOS: Record<string, string> = {
  "mobiluri-telefonebi": "photo-1592890288564-76628a30a657",
  kompiuterebi: "photo-1525547719571-a2d4ac8945e2",
  televizorebi: "photo-1560169897-fc0cdbdfa4d5",
  "saretskhi-mankanebi": "photo-1626806819282-2c1dc01a5e0c",
  "gatboba-da-gagrileba": "photo-1718203862467-c33159fdc504",
  "tsvrili-teknika": "photo-1595644258096-69155da290fd",
  "samzareulos-teknika": "photo-1556911220-bff31c812dba",
  saqofatskhovrebo: "photo-1721613877687-c9099b698faa",
  "baghi-da-ezos-inventari": "photo-1621272156568-7306716648df",
  sabavshvo: "photo-1714392512700-4cab9e51710b",
  "sheni-avto": "photo-1605437241278-c1806d14a4d9",
  "agro-khelsatsqoebi": "photo-1645651964715-d200ce0939cc",
  "tavis-movla": "photo-1727364438136-6edc10ef0a52",
  skhvadaskhva: "photo-1518770660439-4636190af475",
  kotejebi: "photo-1449158743715-0a90ebb6d2d8",
  auzebi: "photo-1562016600-ece13e8ba570",
  "industriuli-danadgarebi": "photo-1717386255773-1e3037c81788",
  aveji: "photo-1555041469-a586c61ea9bc",
  "agro-teknika": "photo-1594771804886-a933bb2d609b",
};

/** hero-ს სლაიდები — განიერი კადრები */
const HERO_PHOTOS = [
  "photo-1556911220-bff31c812dba",
  "photo-1484154218962-a197022b5858",
  "photo-1560169897-fc0cdbdfa4d5",
];

function init() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    console.error("❌ Firebase Admin-ის ცვლადები აკლია (.env.local)");
    process.exit(1);
  }
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    console.error("❌ Cloudinary-ის ცვლადები აკლია (.env.local)");
    process.exit(1);
  }
  if (!getApps().length) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
  return getFirestore();
}

async function uploadRemote(photoId: string, width: number, folder: string): Promise<string> {
  const source = `https://images.unsplash.com/${photoId}?w=${width}&q=80&fm=jpg`;

  const body = new FormData();
  body.append("file", source);
  body.append("upload_preset", UPLOAD_PRESET as string);
  body.append("folder", folder);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: "POST",
    body,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Cloudinary ${res.status}: ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as { secure_url?: string };
  if (!data.secure_url) throw new Error("secure_url არ დაბრუნდა");
  return data.secure_url;
}

async function main() {
  const force = process.argv.includes("--force");
  const db = init();

  console.log("\nკატეგორიების ფოტოები:\n");

  let done = 0;
  let skipped = 0;

  for (const [slug, photoId] of Object.entries(CATEGORY_PHOTOS)) {
    const ref = db.collection("categories").doc(slug);
    const snap = await ref.get();

    if (!snap.exists) {
      console.log(`  ? ${slug} — კატეგორია ვერ მოიძებნა, გამოტოვდა`);
      continue;
    }
    if (snap.data()?.imageUrl && !force) {
      skipped++;
      continue;
    }

    try {
      const url = await uploadRemote(photoId, 1200, "categories");
      await ref.update({ imageUrl: url });
      done++;
      console.log(`  + ${slug}`);
    } catch (err) {
      console.log(`  ✗ ${slug} — ${err instanceof Error ? err.message : err}`);
    }
  }

  console.log(`\n  ${done} ატვირთულია, ${skipped} გამოტოვდა (უკვე ჰქონდა ფოტო)`);

  // ── hero-ს სლაიდები ──
  const homeRef = db.collection("settings").doc("home");
  const home = await homeRef.get();
  const existingSlides = home.data()?.heroSlides;

  if (Array.isArray(existingSlides) && existingSlides.length > 0 && !force) {
    console.log("\n  hero-ს სლაიდები უკვე არსებობს — გამოტოვდა\n");
    return;
  }

  console.log("\nhero-ს სლაიდები:\n");
  const slides: string[] = [];
  for (const photoId of HERO_PHOTOS) {
    try {
      const url = await uploadRemote(photoId, 2000, "hero");
      slides.push(url);
      console.log(`  + ${photoId}`);
    } catch (err) {
      console.log(`  ✗ ${photoId} — ${err instanceof Error ? err.message : err}`);
    }
  }

  if (slides.length > 0) {
    await homeRef.set({ heroSlides: slides }, { merge: true });
  }

  console.log(`\n✓ მზადაა. ფოტოები ჩანაცვლებადია ადმინკიდან.\n`);
}

main().catch((err) => {
  console.error("❌ ვერ შესრულდა:", err);
  process.exit(1);
});
