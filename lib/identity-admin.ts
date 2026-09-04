import "server-only";
import { getAdminApp } from "@/lib/firebase-admin";

/**
 * Firebase Auth-ის მომხმარებლების მართვა REST-ით.
 *
 * ⚠ რატომ არა `firebase-admin/auth`: ის Vercel-ზე საერთოდ არ იტვირთება.
 * firebase-admin Next-ის ჩაშენებული სიით external-ია, `auth` ქვემოდული კი
 * jwks-rsa → jose@6-ზე გადის, რომელიც სუფთა ESM-ია — შედეგი ERR_REQUIRE_ESM.
 * ლოკალურად ეს არ ჩანს (Node-ის require(ESM) მუშაობს), ამიტომ `next dev`
 * მწვანეა და პროდაქშენი წითელი. იხ. lib/admin-auth.ts და docs/status.md.
 *
 * 2026-09-04: სწორედ ამან გატეხა მენეჯერის დამატება ცოცხალ საიტზე.
 * ტოკენის შემოწმება უკვე REST-ზე იყო გადატანილი, მომხმარებლის შექმნა კი
 * კვლავ `getAuth()`-ს იძახებდა და პანელი „მენეჯერი ვერ დაემატა"-ს აბრუნებდა.
 *
 * აქ იგივე პრინციპია: სამუშაოს Google აკეთებს, ჩვენ REST-ს ვუძახებთ.
 * განსხვავება lib/admin-auth.ts-თან: იქ ვიზიტორის ტოკენი მოწმდება და
 * საკმარისია საჯარო API-გასაღები; აქ სხვისი ანგარიშის ნახვა და შექმნაა,
 * ანუ სერვისული ანგარიშის OAuth-ტოკენი გვჭირდება. მას `cert()`-ის
 * კრედენშალიდან ვიღებთ — `firebase-admin/app` გამართულად მუშაობს.
 */

const BASE = "https://identitytoolkit.googleapis.com/v1/projects";
const TIMEOUT_MS = 8000;

export type IdentityUser = { uid: string; email: string };

async function accessToken(): Promise<string> {
  const credential = getAdminApp().options.credential;
  if (!credential) throw new Error("credential არ არის ხელმისაწვდომი");

  const token = await credential.getAccessToken();
  if (!token?.access_token) throw new Error("OAuth ტოკენი ვერ მივიღეთ");

  return token.access_token;
}

function projectId(): string {
  const id = process.env.FIREBASE_PROJECT_ID?.trim();
  if (!id) throw new Error("FIREBASE_PROJECT_ID არ არის მითითებული");
  return id;
}

async function call(path: string, body: unknown): Promise<Response> {
  const token = await accessToken();
  return fetch(`${BASE}/${projectId()}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** მომხმარებელი ელფოსტით; `null` თუ ასეთი არ არსებობს. */
export async function findUserByEmail(email: string): Promise<IdentityUser | null> {
  const res = await call("/accounts:lookup", { email: [email] });

  /*
    ⚠ არარსებული ელფოსტა 200-ს აბრუნებს ცარიელი პასუხით და არა 404-ს.
    თუ ამას არ გავითვალისწინებთ, „მომხმარებელი არ მოიძებნა" შეცდომად
    ჩაითვლება და დამატება ტყუილად ჩავარდება.
  */
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`lookup ჩავარდა (${res.status}): ${detail.slice(0, 200)}`);
  }

  const data: { users?: Array<{ localId?: string; email?: string }> } = await res.json();
  const user = data.users?.[0];
  if (!user?.localId) return null;

  return { uid: user.localId, email: user.email ?? email };
}

/** ახალი მომხმარებელი; ელფოსტა დადასტურებულად ინიშნება, რომ პანელში შესვლა მაშინვე შეეძლოს. */
export async function createUser(email: string, password: string): Promise<IdentityUser> {
  const res = await call("/accounts", { email, password, emailVerified: true });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`შექმნა ჩავარდა (${res.status}): ${detail.slice(0, 200)}`);
  }

  const data: { localId?: string; email?: string } = await res.json();
  if (!data.localId) throw new Error("შექმნის პასუხში localId არ არის");

  return { uid: data.localId, email: data.email ?? email };
}
