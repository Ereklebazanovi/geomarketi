import "server-only";
import { getAdminDb } from "@/lib/firebase-admin";

/**
 * ადმინის ავტორიზაცია API route-ებისთვის.
 *
 * ⚠ `firebase-admin/auth` აქ განზრახ არ გამოიყენება.
 *
 * firebase-admin Next-ის ჩაშენებული სიით external-ია, ანუ runtime-ზე
 * `require()`-ით იტვირთება. მისი `auth` ქვემოდული jwks-rsa-ზე გადის, ის კი
 * jose@6-ზე, რომელიც სუფთა ESM-ია. Vercel-ზე ეს ERR_REQUIRE_ESM-ია და
 * მოდული საერთოდ არ იტვირთება. ლოკალურად არ ჩანს, რადგან იქ Node-ის
 * require(ESM) მუშაობს. jose-ის დაწევა შეუძლებელია: jwks-rsa ^6.1.3-ს ითხოვს.
 *
 * ამიტომ ტოკენს თავად Google ამოწმებს: მას identitytoolkit-ს ვუგზავნით და
 * პასუხად uid-ს ვიღებთ. კრიპტოგრაფიას ჩვენ არ ვწერთ.
 *
 * ფასი: თითო ადმინის მოთხოვნაზე ერთი ქსელური ზარი. ორი route-ისთვის,
 * რომელსაც დღეში რამდენიმე ათეული გამოძახება აქვს, ეს უმნიშვნელოა.
 */

const LOOKUP_URL = "https://identitytoolkit.googleapis.com/v1/accounts:lookup";
const TIMEOUT_MS = 8000;

type LookupUser = { localId?: string; disabled?: boolean };

/** ტოკენს ამოწმებს Google-თან და აბრუნებს uid-ს, ან null-ს. */
async function uidFromToken(idToken: string): Promise<string | null> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) {
    console.error("[admin-auth] NEXT_PUBLIC_FIREBASE_API_KEY არ არის მითითებული");
    return null;
  }

  try {
    const res = await fetch(`${LOOKUP_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    // ვადაგასული ან გაყალბებული ტოკენი 400-ს იძლევა
    if (!res.ok) return null;

    const data: { users?: LookupUser[] } = await res.json();
    const user = data.users?.[0];
    if (!user?.localId || user.disabled) return null;

    return user.localId;
  } catch (err) {
    console.error("[admin-auth] ტოკენის შემოწმება ვერ შესრულდა", err);
    return null;
  }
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

  const token = header.slice(7).trim();
  if (!token) return null;

  const uid = await uidFromToken(token);
  if (!uid) return null;

  try {
    const adminDoc = await getAdminDb().collection("admins").doc(uid).get();
    return adminDoc.exists ? uid : null;
  } catch (err) {
    console.error("[admin-auth] admins-ის წაკითხვა ვერ შესრულდა", err);
    return null;
  }
}
