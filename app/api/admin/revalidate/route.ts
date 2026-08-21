import { revalidatePath } from "next/cache";
import { verifyAdmin } from "@/lib/admin-auth";

/**
 * ISR-ის ინვალიდაცია ადმინის ცვლილების შემდეგ.
 *
 * §10.3: საჯარო გვერდები `revalidate = 300`-ზეა და არა `force-dynamic`-ზე,
 * ანუ ყოველი ვიზიტი Firestore-ის წაკითხვას აღარ ნიშნავს. რომ კლიენტმა
 * ცვლილება მაშინვე დაინახოს, ჩაწერის შემდეგ ეს route ეძახება.
 *
 * ჩაწერას თავად კლიენტის SDK ასრულებს (Firestore-ის წესები = ერთადერთი
 * უსაფრთხოების საზღვარი), აქ მხოლოდ ქეშს ვასუფთავებთ.
 */

/** დაშვებული გზები — თვითნებურ path-ს არ ვიღებთ. */
const ALLOWED = new Set(["categories", "products", "blog", "home", "all"]);

export async function POST(request: Request) {
  const uid = await verifyAdmin(request);
  if (!uid) {
    return Response.json({ error: "წვდომა აკრძალულია" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const scope: string = body?.scope ?? "all";

  if (!ALLOWED.has(scope)) {
    return Response.json({ error: "უცნობი scope" }, { status: 400 });
  }

  // ლოკალის სეგმენტი დინამიურია, ამიტომ layout-დონეზე ვასუფთავებთ —
  // ერთი გამოძახება სამივე ენას ფარავს.
  revalidatePath("/[locale]", "layout");

  /*
    ⚠ ნავბარის ძებნის ინდექსი ცალკე უნდა დასახელდეს: ის `/api`-შია და
    `/[locale]` layout-ის ხეში არ ხვდება. ამის გარეშე ახალი პროდუქტი
    კატალოგში მაშინვე გამოჩნდებოდა, ჩამოსაშლელ მინიშნებებში კი ნახევარ
    საათამდე დაიგვიანებდა — ჩუმი შეუსაბამობა, რომელსაც ვერავინ მიხვდებოდა.
  */
  revalidatePath("/api/search-index");

  return Response.json({ revalidated: true, scope });
}
