/**
 * პირველი ადმინის შექმნა.
 *
 * გაშვება:
 *   npm run create:admin -- admin@geomarti.ge "პაროლი123"
 *
 * დავიწყებული პაროლის შეცვლა (მომხმარებელი უკვე არსებობს):
 *   npm run create:admin -- admin@geomarti.ge "ახალიპაროლი" --set-password
 *
 * რას აკეთებს:
 *   1. ქმნის (ან პოულობს) Firebase Auth-ის მომხმარებელს
 *   2. `--set-password`-ით არსებულს პაროლს უცვლის
 *   3. წერს `admins/{uid}` დოკუმენტს — სწორედ ეს ანიჭებს წვდომას
 *
 * ⚠ `admins` კოლექციაში ჩაწერა Firestore-ის წესებით აკრძალულია (`allow write: if false`),
 * ანუ ადმინის დამატება მხოლოდ Admin SDK-იდან შეიძლება — ბრაუზერიდან ვერავინ
 * მიანიჭებს თავს უფლებებს. ამიტომაა ეს ცალკე სკრიპტი.
 */

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

function init() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      "❌ Firebase Admin-ის ცვლადები აკლია (.env.local: FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY)",
    );
    process.exit(1);
  }

  if (!getApps().length) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
}

async function main() {
  const [email, password] = process.argv.slice(2);

  if (!email || !password) {
    console.error('გამოყენება: npm run create:admin -- <email> "<password>"');
    process.exit(1);
  }
  if (password.length < 6) {
    console.error("❌ პაროლი მინიმუმ 6 სიმბოლო უნდა იყოს (Firebase-ის მოთხოვნა)");
    process.exit(1);
  }

  init();
  const auth = getAuth();
  const db = getFirestore();

  /*
    არსებულ მომხმარებელს პაროლი ნაგულისხმევად არ ეცვლება: სკრიპტის ორჯერ
    გაშვება შემთხვევით არავის უნდა ჩამოართვას წვდომა. დავიწყებული პაროლის
    შემთხვევაში საჭიროა ცხადი დათქმა.
  */
  const setPassword = process.argv.includes("--set-password");

  let uid: string;
  try {
    const existing = await auth.getUserByEmail(email);
    uid = existing.uid;

    if (setPassword) {
      await auth.updateUser(uid, { password });
      console.log(`↻ პაროლი შეიცვალა: ${email}`);
    } else {
      console.log(`ℹ მომხმარებელი უკვე არსებობს: ${email}`);
      console.log("  პაროლის შესაცვლელად დაამატე --set-password");
    }
  } catch {
    const created = await auth.createUser({ email, password, emailVerified: true });
    uid = created.uid;
    console.log(`+ შეიქმნა Auth მომხმარებელი: ${email}`);
  }

  await db.collection("admins").doc(uid).set(
    {
      email,
      createdAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  console.log(`✓ admins/${uid} ჩაიწერა — წვდომა მინიჭებულია\n`);
  console.log("  შესვლა: /admin/login");
}

main().catch((err) => {
  console.error("❌ ვერ შესრულდა:", err);
  process.exit(1);
});
