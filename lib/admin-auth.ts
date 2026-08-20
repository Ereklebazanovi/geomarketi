import "server-only";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getAdminApp, getAdminDb } from "@/lib/firebase-admin";

/**
 * ადმინის ავტორიზაცია API route-ებისთვის.
 *
 * ⚠ ეს ფაილი ცალკე დგას სწორედ იმიტომ, რომ `firebase-admin/auth`-ის
 * იმპორტი Vercel-ზე ვარდება: external პაკეტი runtime-ზე `require()`-ით
 * იტვირთება, `auth` კი jwks-rsa → jose@6 (სუფთა ESM) ჯაჭვზე გადის და
 * იძლევა ERR_REQUIRE_ESM-ს.
 *
 * სანამ ეს კოდი lib/firebase-admin.ts-ში იჯდა, ჯაჭვს ყველა route ეხებოდა
 * და საჯარო ლიდის ფორმაც კი 500-ს აბრუნებდა. ახლა მხოლოდ /api/admin/*
 * არის დამოკიდებული და საჯარო გზები გამართულია.
 *
 * ⚠ ეს ფაილი Vercel-ზე ჯერ კიდევ ვარდება. გამოსავალი, რომელიც ჯერ არ
 * გადაწყვეტილა: ტოკენის შემოწმება `jose`-ით პირდაპირ, Google-ის საჯარო
 * გასაღებებით (jose Next-ის external სიაში არ არის, ანუ იფუთება და
 * ESM პრობლემა ქრება).
 */

function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

/**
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
