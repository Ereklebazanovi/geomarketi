/**
 * ცოცხალი settings/general-ის რეალური მდგომარეობა — გამოცნობის მაგივრად.
 *
 * გაშვება:  npm run check:settings
 *
 * წამკითხავს პირდაპირ Firestore-იდან (Admin SDK, წესებს გვერდს უვლის),
 * ანუ პასუხობს კითხვას "რა წერია ახლა ცოცხალ ბაზაში", არა "რა უნდა
 * ეწეროს". სასარგებლოა გაშვების წინ: არასწორი ელფოსტა/ტელეფონი ან
 * დარჩენილი დემო-მონაცემები აქედან ჩანს ერთი შეხედვით.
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

async function main() {
  const db = init();

  const settingsSnap = await db.collection("settings").doc("general").get();
  const s = settingsSnap.data() ?? {};
  console.log("\nსაკონტაქტო (settings/general):");
  console.log("  email:         ", s.email ?? "—");
  console.log("  phonePrimary:  ", s.phonePrimary ?? "—");
  console.log("  phoneWhatsapp: ", s.phoneWhatsapp ?? "—");
  console.log("  phoneViber:    ", s.phoneViber ?? "—");
  console.log("  messengerPage: ", s.messengerPage ?? "—");
  console.log("  installmentEmail:", s.installmentEmail === false ? "გამორთულია" : "ჩართულია");

  const products = await db.collection("products").where("isActive", "==", true).get();
  const demoProducts = products.docs.filter((p) => p.id.startsWith("demo-"));
  console.log("\nპროდუქტები:");
  console.log("  აქტიური სულ:   ", products.size);
  console.log("  მათგან demo-:  ", demoProducts.length, demoProducts.length > 0 ? "⚠ გასაწმენდი" : "");

  const blog = await db.collection("blog").get();
  const demoBlog = blog.docs.filter((p) => p.id.startsWith("demo-"));
  console.log("\nბლოგი:");
  console.log("  სულ:           ", blog.size);
  console.log("  მათგან demo-:  ", demoBlog.length, demoBlog.length > 0 ? "⚠ გასაწმენდი" : "");

  const admins = await db.collection("admins").get();
  console.log("\nადმინები:", admins.docs.map((a) => a.data().email).join(", ") || "—");
  console.log("");
}

main().catch((err) => {
  console.error("❌ ვერ შესრულდა:", err);
  process.exit(1);
});
