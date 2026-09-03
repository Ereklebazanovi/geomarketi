/** ცოცხალი settings/general-ის რეალური მდგომარეობა — გამოცნობის მაგივრად. */
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

function init() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    console.error("❌ Firebase Admin-ის ცვლადები აკლია");
    process.exit(1);
  }
  if (!getApps().length) initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  return getFirestore();
}

const db = init();
const doc = await db.collection("settings").doc("general").get();
const d = doc.data() ?? {};
console.log("email:", d.email);
console.log("phoneViber:", d.phoneViber);
console.log("phonePrimary:", d.phonePrimary);
console.log("phoneWhatsapp:", d.phoneWhatsapp);

const products = await db.collection("products").where("isActive", "==", true).get();
const demo = products.docs.filter((p) => p.id.startsWith("demo-"));
console.log("\nაქტიური პროდუქტი სულ:", products.size, "| მათგან demo-:", demo.length);

const blog = await db.collection("blog").get();
const demoBlog = blog.docs.filter((p) => p.id.startsWith("demo-"));
console.log("ბლოგპოსტი სულ:", blog.size, "| მათგან demo-:", demoBlog.length);

const admins = await db.collection("admins").get();
console.log("\nადმინები:", admins.docs.map((a) => a.data().email).join(", "));
