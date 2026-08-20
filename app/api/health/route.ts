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
export async function GET() {
  return Response.json({
    ok: true,
    node: process.version,
    hasFirebaseProject: Boolean(process.env.FIREBASE_PROJECT_ID),
    hasFirebaseEmail: Boolean(process.env.FIREBASE_CLIENT_EMAIL),
    hasFirebaseKey: Boolean(process.env.FIREBASE_PRIVATE_KEY),
    keyLooksMultiline: (process.env.FIREBASE_PRIVATE_KEY ?? "").includes("\\n"),
  });
}
