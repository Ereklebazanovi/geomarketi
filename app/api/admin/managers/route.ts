import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { verifyAdmin } from "@/lib/admin-auth";
import { createUser, findUserByEmail } from "@/lib/identity-admin";

/**
 * მენეჯერების მართვა.
 *
 * ⚠ რატომ სერვერზე და არა კლიენტის SDK-ით: `admins` კოლექციაზე
 * Firestore-ის წესები `allow write: if false`-ია, წაკითხვა კი მხოლოდ
 * საკუთარ დოკუმენტზე. სხვაგვარად ნებისმიერ დარეგისტრირებულს შეეძლებოდა
 * თავისთვის ადმინობის მინიჭება. ანუ სიის ჩვენებაც კი მხოლოდ Admin SDK-ით
 * არის შესაძლებელი.
 *
 * წვდომის მოხსნა `admins/{uid}` დოკუმენტის წაშლაა და არა Auth
 * მომხმარებლის განადგურება: ანგარიში რჩება, პანელზე უფლება ქრება.
 * ასე შემთხვევითი წაშლა შექცევადია.
 */

const MIN_PASSWORD = 8;

type ManagerRow = { uid: string; email: string; createdAt: number | null };

export async function GET(request: Request) {
  const uid = await verifyAdmin(request);
  if (!uid) return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });

  const snap = await getAdminDb().collection("admins").get();
  const managers: ManagerRow[] = snap.docs.map((d) => {
    const data = d.data();
    return {
      uid: d.id,
      email: typeof data.email === "string" ? data.email : "",
      createdAt: data.createdAt?.toMillis?.() ?? null,
    };
  });

  return Response.json({ managers, currentUid: uid });
}

export async function POST(request: Request) {
  const uid = await verifyAdmin(request);
  if (!uid) return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!email || !email.includes("@")) {
    return Response.json({ error: "ელფოსტა არასწორია" }, { status: 400 });
  }
  if (password.length < MIN_PASSWORD) {
    return Response.json(
      { error: `პაროლი უნდა იყოს მინიმუმ ${MIN_PASSWORD} სიმბოლო` },
      { status: 400 },
    );
  }

  try {
    /*
      არსებულ მომხმარებელს პაროლს განზრახ არ ვუცვლით: თუ ადამიანს უკვე
      აქვს ანგარიში, ახალი მენეჯერის დამატებამ მისი პაროლი არ უნდა
      გადააწეროს. ასეთ შემთხვევაში მხოლოდ უფლებას ვანიჭებთ.
    */
    const existing = await findUserByEmail(email);
    let targetUid: string;
    let created = false;

    if (existing) {
      targetUid = existing.uid;
    } else {
      const user = await createUser(email, password);
      targetUid = user.uid;
      created = true;
    }

    await getAdminDb()
      .collection("admins")
      .doc(targetUid)
      .set({ email, createdAt: FieldValue.serverTimestamp() }, { merge: true });

    return Response.json({ ok: true, uid: targetUid, created });
  } catch (err) {
    console.error("[managers] დამატება ჩავარდა", err);

    /*
      მიზეზს ცხადად ვაბრუნებთ: route ისედაც ადმინისთვისაა და 2026-09-04-ს
      სწორედ ბუნდოვანმა „ვერ დაემატა"-მ დამალა ნამდვილი მიზეზი — პასუხი
      ერთნაირად გამოიყურებოდა სუსტ პაროლზეც და მოდულის ჩავარდნაზეც.
    */
    const detail = err instanceof Error ? err.message : "";
    const weakPassword = detail.includes("WEAK_PASSWORD");
    const duplicate = detail.includes("EMAIL_EXISTS");

    return Response.json(
      {
        error: weakPassword
          ? "პაროლი ძალიან სუსტია"
          : duplicate
            ? "ასეთი ელფოსტა უკვე რეგისტრირებულია"
            : "მენეჯერი ვერ დაემატა",
        detail: detail.slice(0, 300),
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const uid = await verifyAdmin(request);
  if (!uid) return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const targetUid = typeof body?.uid === "string" ? body.uid : "";

  if (!targetUid) return Response.json({ error: "uid აკლია" }, { status: 400 });

  /*
    ⚠ ორი დაცვა თვითდაბლოკვისგან:
      - საკუთარ თავს ვერავინ მოიხსნის წვდომას
      - ბოლო ადმინი ვერ წაიშლება

    ამის გარეშე ერთი შემთხვევითი დაჭერა პანელს სამუდამოდ დაკეტავდა და
    აღდგენა მხოლოდ ტერმინალიდან, სერვისული გასაღებით იქნებოდა შესაძლებელი.
  */
  if (targetUid === uid) {
    return Response.json({ error: "საკუთარი წვდომის მოხსნა შეუძლებელია" }, { status: 400 });
  }

  const db = getAdminDb();
  const all = await db.collection("admins").get();
  if (all.size <= 1) {
    return Response.json({ error: "ბოლო ადმინი ვერ წაიშლება" }, { status: 400 });
  }

  await db.collection("admins").doc(targetUid).delete();
  return Response.json({ ok: true });
}
