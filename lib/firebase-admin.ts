import "server-only";
import { initializeApp, getApps, cert, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

/*
  ⚠ `firebase-admin/auth` აქ განზრახ არ იმპორტირდება.

  firebase-admin Next-ის ჩაშენებული სიით external-ია, ანუ runtime-ზე
  `require()`-ით იტვირთება. `auth` ქვემოდული jwks-rsa-ზე გადის, ის კი
  jose@6-ზე, რომელიც სუფთა ESM-ია — Vercel-ზე ეს ERR_REQUIRE_ESM-ია და
  მოდულის ჩატვირთვა მთლიანად ვარდება.

  სანამ ეს ფაილი auth-საც იმპორტავდა, ყველა API route 500-ს აბრუნებდა,
  მათ შორის ლიდის ფორმა, რომელსაც ავტორიზაცია საერთოდ არ სჭირდება.
  `app` და `firestore` ქვემოდულები გამართულად იტვირთება.

  ავტორიზაცია გატანილია lib/admin-auth.ts-ში: მას მხოლოდ /api/admin/*
  იმპორტავს და ამ ჯაჭვს საჯარო გზები აღარ ეხება.
*/

/**
 * Admin SDK — ზარმაცი ინიციალიზაციით.
 *
 * ⚠ ინიციალიზაცია მოდულის იმპორტზე არ ხდება განზრახ: `next build` API route-ების
 * კონფიგურაციას აგროვებს და მოდულს ასრულებს, ანუ credentials-ის გარეშე build
 * ჩავარდებოდა — ლოკალურადაც და Vercel-ზეც. ახლა კრედენშალები მხოლოდ მაშინ
 * გვჭირდება, როცა route რეალურად გამოიძახება.
 */

let app: App | null = null;

function getAdminApp(): App {
  if (app) return app;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  // .env-ში private key-ს ლიტერალური \n აქვს — ვაქცევთ ნამდვილ ხაზის გადატანად
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "Firebase Admin არ არის კონფიგურირებული: FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY",
    );
  }

  app = getApps()[0] ?? initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  return app;
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}

/** ხელმისაწვდომია lib/admin-auth.ts-ისთვის, რომ App ერთი დარჩეს. */
export { getAdminApp };
