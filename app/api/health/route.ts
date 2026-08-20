/**
 * დიაგნოსტიკა: API route-ები Vercel-ზე 500-ს აბრუნებენ, ლოკალურ production
 * build-ში კი მუშაობენ.
 *
 * ეს route განზრახ არაფერს იმპორტავს. დანარჩენი სამივე route
 * `lib/firebase-admin`-ზე გადის, ანუ თუ ეს მუშაობს და ისინი არა, მიზეზი
 * საერთო დამოკიდებულებაა და არა თავად route-ები.
 *
 * ⚠ დიაგნოსტიკის დასრულებისთანავე წასაშლელია.
 */
/** ცალკეული იმპორტი try/catch-ში, რომ ზუსტი შეცდომა დავინახოთ. */
async function probe(name: string, load: () => Promise<unknown>) {
  try {
    await load();
    return { [name]: "ok" };
  } catch (err) {
    return { [name]: err instanceof Error ? `${err.name}: ${err.message}` : String(err) };
  }
}

export async function GET() {
  const probes = Object.assign(
    {},
    await probe("firebase-admin/app", () => import("firebase-admin/app")),
    await probe("firebase-admin/auth", () => import("firebase-admin/auth")),
    await probe("firebase-admin/firestore", () => import("firebase-admin/firestore")),
    await probe("lib/firebase-admin", () => import("@/lib/firebase-admin")),
    await probe("lib/admin-auth", () => import("@/lib/admin-auth")),
  );

  return Response.json({
    ok: true,
    node: process.version,
    hasFirebaseProject: Boolean(process.env.FIREBASE_PROJECT_ID),
    hasFirebaseEmail: Boolean(process.env.FIREBASE_CLIENT_EMAIL),
    hasFirebaseKey: Boolean(process.env.FIREBASE_PRIVATE_KEY),
    keyLooksMultiline: (process.env.FIREBASE_PRIVATE_KEY ?? "").includes("\\n"),
    probes,
  });
}
