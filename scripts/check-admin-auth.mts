/**
 * ადმინის ავტორიზაციის სრული შემოწმება, კლიენტის პაროლის გარეშე.
 *
 *   npm run check:auth [url]
 *
 * რატომ არსებობს: `check:admin` ნამდვილ პაროლს ითხოვს. როცა პაროლი ხელთ
 * არ არის, დადებითი გზა (ნამდვილი ადმინი გადის) შეუმოწმებელი რჩება, ხოლო
 * მარტო უარყოფითი გზის შემოწმება ცრუ სიმშვიდეს იძლევა: ავტორიზაცია,
 * რომელიც ყველას უარყოფს, ასევე „წარმატებით" ბლოკავს უცხოს.
 *
 * რას ამოწმებს:
 *   1. ადმინი (admins/{uid} აქვს)        → უნდა გაიაროს
 *   2. ჩვეულებრივი მომხმარებელი          → უნდა დაიბლოკოს
 *   3. ტოკენის გარეშე                    → უნდა დაიბლოკოს
 *
 * მე-2 ყველაზე მნიშვნელოვანია: ვალიდური Firebase ტოკენი საკმარისი არ
 * უნდა იყოს, თორემ ნებისმიერ დარეგისტრირებულს პანელზე წვდომა ექნება.
 *
 * ⚠ დროებით მომხმარებლებს ქმნის და ბოლოს შლის, ჩავარდნის შემთხვევაშიც.
 */

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const BASE = process.argv[2]?.replace(/\/+$/, "") ?? "https://geomarti.ge";
const API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;

function init() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    console.error("❌ Firebase Admin-ის ცვლადები აკლია (.env.local)");
    process.exit(1);
  }
  if (!API_KEY) {
    console.error("❌ NEXT_PUBLIC_FIREBASE_API_KEY აკლია (.env.local)");
    process.exit(1);
  }
  if (!getApps().length) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
}

/** პაროლით შესვლა და ID ტოკენის აღება — იმავე გზით, რასაც ბრაუზერი იყენებს. */
async function signIn(email: string, password: string): Promise<string> {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  if (!res.ok) throw new Error(`signIn ${res.status}: ${(await res.text()).slice(0, 160)}`);
  const data = (await res.json()) as { idToken?: string };
  if (!data.idToken) throw new Error("idToken არ დაბრუნდა");
  return data.idToken;
}

let failures = 0;

function report(name: string, ok: boolean, detail = "") {
  if (!ok) failures++;
  console.log(`  ${ok ? "✓" : "✗"} ${name.padEnd(52)}${detail}`);
}

async function callRoute(path: string, token?: string, body: unknown = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return res.status;
}

/**
 * ⚠ გადამისამართების ხაფანგი.
 *
 * თუ მისამართი სხვა ჰოსტზე გადამისამართებს (მაგ. geomarti.ge → www),
 * `fetch` უსაფრთხოების მიზეზით აგდებს `Authorization` ჰედერს და ყველა
 * ზარი 401-ს აბრუნებს. ეს ავტორიზაციის ხარვეზად გამოიყურება, სინამდვილეში
 * კი დომენის კონფიგურაციის საკითხია. ერთხელ უკვე შეგვაცდინა.
 */
async function warnOnCrossHostRedirect(): Promise<void> {
  try {
    const res = await fetch(`${BASE}/api/admin/revalidate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      redirect: "manual",
    });
    const location = res.headers.get("location");
    if (!location) return;

    const target = new URL(location, BASE);
    if (target.host !== new URL(BASE).host) {
      console.log(
        `⚠ ${new URL(BASE).host} გადამისამართებს ${target.host}-ზე.\n` +
          "  ასეთ დროს fetch აგდებს Authorization ჰედერს და შედეგი ცრუდ ჩავარდება.\n" +
          `  გაუშვი პირდაპირ: npm run check:auth -- ${target.origin}\n`,
      );
    }
  } catch {
    // შემოწმება არასავალდებულოა
  }
}

async function main() {
  init();
  const auth = getAuth();
  const db = getFirestore();

  await warnOnCrossHostRedirect();

  const stamp = Date.now();
  const adminEmail = `zz-authcheck-admin-${stamp}@geomarti.ge`;
  const plainEmail = `zz-authcheck-plain-${stamp}@geomarti.ge`;
  const password = `Zz!${stamp}aA`;

  const created: string[] = [];

  console.log(`\nავტორიზაციის შემოწმება: ${BASE}\n`);

  try {
    // 1. ადმინი: Auth მომხმარებელი + admins/{uid}
    const adminUser = await auth.createUser({ email: adminEmail, password, emailVerified: true });
    created.push(adminUser.uid);
    await db.collection("admins").doc(adminUser.uid).set({ email: adminEmail, temporary: true });

    // 2. ჩვეულებრივი: Auth მომხმარებელი admins-ის ჩანაწერის გარეშე
    const plainUser = await auth.createUser({ email: plainEmail, password, emailVerified: true });
    created.push(plainUser.uid);

    const adminToken = await signIn(adminEmail, password);
    const plainToken = await signIn(plainEmail, password);

    console.log("ადმინი (admins/{uid} აქვს) — უნდა გაიაროს:\n");
    const rv = await callRoute("/api/admin/revalidate", adminToken, { scope: "all" });
    report("/api/admin/revalidate", rv === 200, `HTTP ${rv}`);

    const tr = await callRoute("/api/admin/translate", adminToken, {
      text: "გამარჯობა",
      from: "ka",
      to: "en",
    });
    report("/api/admin/translate", tr === 200, `HTTP ${tr}`);

    console.log("\nჩვეულებრივი მომხმარებელი — წესებმა უნდა დაბლოკოს:\n");
    const rv2 = await callRoute("/api/admin/revalidate", plainToken, { scope: "all" });
    report("/api/admin/revalidate", rv2 === 401, `HTTP ${rv2}`);

    const tr2 = await callRoute("/api/admin/translate", plainToken, {
      text: "გამარჯობა",
      from: "ka",
      to: "en",
    });
    report("/api/admin/translate", tr2 === 401, `HTTP ${tr2}`);

    console.log("\nტოკენის გარეშე — უნდა დაიბლოკოს:\n");
    const rv3 = await callRoute("/api/admin/revalidate");
    report("/api/admin/revalidate", rv3 === 401, `HTTP ${rv3}`);
  } finally {
    // დროებითი ჩანაწერები არასოდეს უნდა დარჩეს ბაზაში
    for (const uid of created) {
      await db.collection("admins").doc(uid).delete().catch(() => {});
      await auth.deleteUser(uid).catch(() => {});
    }
    if (created.length) console.log(`\n  ${created.length} დროებითი მომხმარებელი წაიშალა`);
  }

  if (failures === 0) {
    console.log("\n✓ ავტორიზაცია გამართულია: ადმინი გადის, სხვა არა.\n");
  } else {
    console.log(`\n✗ ${failures} შემოწმება ჩავარდა.\n`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("❌ ვერ შესრულდა:", err);
  process.exit(1);
});
