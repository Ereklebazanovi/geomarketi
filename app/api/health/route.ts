/**
 * დროებითი დიაგნოსტიკა: API route-ები Vercel-ზე 500-ს აბრუნებდნენ,
 * ლოკალურ production build-ში კი მუშაობდნენ.
 *
 * ეს route განზრახ არაფერს იმპორტავს. თუ ის მუშაობს და დანარჩენები არა,
 * მიზეზი საერთო დამოკიდებულებაა (firebase-admin), და არა თავად route-ები.
 *
 * ⚠ დიაგნოსტიკის დასრულებისთანავე წასაშლელია.
 */
export async function GET() {
  return Response.json({
    ok: true,
    node: process.version,
    hasFirebaseKey: Boolean(process.env.FIREBASE_PRIVATE_KEY),
    hasFirebaseEmail: Boolean(process.env.FIREBASE_CLIENT_EMAIL),
    hasFirebaseProject: Boolean(process.env.FIREBASE_PROJECT_ID),
  });
}
