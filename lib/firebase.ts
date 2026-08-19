import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

/**
 * კლიენტის მხარის Firebase.
 * გამოიყენება მხოლოდ იქ, სადაც მართლა საჭიროა: ადმინის ავთენტიფიკაცია და
 * real-time სიები (მაგ. ახალი მოთხოვნების badge). საჯარო გვერდების კითხვა
 * სერვერზე, Admin SDK-ით ხდება — იხ. lib/firebase-admin.ts.
 */
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Next.js-ის hot reload-ზე რომ ხელახლა არ დაინიციალიზდეს
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export { app };
