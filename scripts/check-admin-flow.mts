/**
 * ადმინის სრული ჯაჭვის შემოწმება ნამდვილი ტოკენით.
 *
 * გაშვება (სერვერი უნდა მუშაობდეს):
 *   npm run check:admin -- <email> <password> [http://localhost:3000]
 *
 * ამოწმებს იმას, რასაც ბრაუზერიდან გავლა დასჭირდებოდა:
 *   შესვლა → პროდუქტის ჩაწერა → API-ები ტოკენით → დასუფთავება.
 */

import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc } from "firebase/firestore";

const [email, password, baseArg] = process.argv.slice(2);
const BASE = baseArg ?? "http://localhost:3000";

if (!email || !password) {
  console.error("გამოყენება: npm run check:admin -- <email> <password> [baseUrl]");
  process.exit(1);
}

const app = initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
});

const auth = getAuth(app);
const db = getFirestore(app);

const TEST_ID = "zz-admin-flow-check";
let failures = 0;

function report(name: string, ok: boolean, detail = "") {
  if (!ok) failures++;
  console.log(`  ${ok ? "✓" : "✗"} ${name}${ok || !detail ? "" : `  → ${detail}`}`);
}

async function main() {
  console.log("\nადმინის ჯაჭვი:\n");

  const cred = await signInWithEmailAndPassword(auth, email, password);
  report(`შესვლა (${email})`, true);

  const adminDoc = await getDoc(doc(db, "admins", cred.user.uid));
  report("admins/{uid} არსებობს", adminDoc.exists());

  // ჩაწერა — ზუსტად ის, რასაც ProductForm აკეთებს
  try {
    await setDoc(doc(db, "products", TEST_ID), {
      slug: TEST_ID,
      title: { ka: "სატესტო პროდუქტი", en: "Test product", ru: "Тестовый товар" },
      description: { ka: "", en: "", ru: "" },
      categoryId: "televizorebi",
      images: ["https://res.cloudinary.com/demo/image/upload/sample.jpg"],
      price: 100,
      oldPrice: null,
      isNegotiable: false,
      inStock: true,
      isActive: false,
      specs: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    report("პროდუქტის ჩაწერა ადმინად", true);
  } catch (err) {
    report("პროდუქტის ჩაწერა ადმინად", false, err instanceof Error ? err.message : String(err));
  }

  const token = await cred.user.getIdToken();

  // ── API-ები ნამდვილი ტოკენით ──
  const revalidate = await fetch(`${BASE}/api/admin/revalidate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ scope: "products" }),
  });
  report(`/api/admin/revalidate → ${revalidate.status}`, revalidate.ok);

  const translateRes = await fetch(`${BASE}/api/admin/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text: "სარეცხი მანქანა", from: "ka", to: "en" }),
  });
  const translateBody = await translateRes.json().catch(() => null);
  report(
    `/api/admin/translate → ${translateRes.status}` +
      (translateBody?.translated ? `  "${translateBody.translated}"` : ""),
    translateRes.ok && Boolean(translateBody?.translated),
    translateBody?.error ?? "",
  );

  // ── დასუფთავება ──
  try {
    await deleteDoc(doc(db, "products", TEST_ID));
    report("სატესტო პროდუქტის წაშლა", true);
  } catch (err) {
    report("სატესტო პროდუქტის წაშლა", false, err instanceof Error ? err.message : String(err));
  }

  console.log(
    failures === 0
      ? "\n✓ ადმინის ჯაჭვი მთლიანად მუშაობს.\n"
      : `\n✗ ${failures} ჩავარდა.\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("შემოწმება ვერ შესრულდა:", err?.message ?? err);
  process.exit(1);
});
