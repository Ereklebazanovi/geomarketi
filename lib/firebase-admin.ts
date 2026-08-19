import "server-only";
import { initializeApp, getApps, cert, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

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

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}

/**
 * ადმინის ავტორიზაცია API route-ებისთვის.
 *
 * ⚠ ტოკენის ვალიდობა საკმარისი არ არის: თუ Firebase Console-ში self-signup
 * ჩართულია, ნებისმიერ დარეგისტრირებულს ექნება ვალიდური ტოკენი. ამიტომ
 * `admins/{uid}` დოკუმენტის არსებობასაც ვამოწმებთ — ზუსტად ისე, როგორც
 * Firestore-ის წესებში.
 *
 * @returns ადმინის uid, ან null თუ წვდომა არ აქვს
 */
export async function verifyAdmin(request: Request): Promise<string | null> {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;

  try {
    const decoded = await getAdminAuth().verifyIdToken(header.slice(7));
    const adminDoc = await getAdminDb().collection("admins").doc(decoded.uid).get();
    return adminDoc.exists ? decoded.uid : null;
  } catch {
    return null;
  }
}
