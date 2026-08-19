/**
 * გრძელი ტირის ამოღება Firestore-ის ტექსტებიდან.
 *
 *   npm run fix:dashes         აჩვენებს, რა შეიცვლებოდა
 *   npm run fix:dashes -- --write  ჩაწერს
 *
 * მიზეზი: " — " ტიპური ნიშანია იმისა, რომ ტექსტი ავტომატურად დაიწერა.
 * seed-სკრიპტებმა ასეთი ტექსტი ბაზაშიც ჩაწერა, ამიტომ კოდის გასწორება
 * საკმარისი არ არის.
 *
 * რუსულში ტირე ზოგჯერ გრამატიკულად სავალდებულოა (მაგ. "Geo Marti — магазин"),
 * ამიტომ ასეთი შემთხვევა ცალკე აღინიშნება და ავტომატურად არ იცვლება.
 */

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const COLLECTIONS = ["settings", "categories", "products", "blog"];

function init() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    console.error("❌ Firebase Admin-ის ცვლადები აკლია (.env.local)");
    process.exit(1);
  }
  if (!getApps().length) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }
  return getFirestore();
}

/** სუბიექტ-პრედიკატის რუსული კონსტრუქცია: წინადადების დასაწყისში "X — Y" */
function isRussianCopula(value: string, index: number): boolean {
  const before = value.slice(0, index);
  const lastStop = Math.max(before.lastIndexOf("."), before.lastIndexOf("!"), before.lastIndexOf("?"));
  const clause = before.slice(lastStop + 1).trim();
  // მოკლე დასაწყისი + კირილიცა = სავარაუდოდ კოპულა
  return clause.length < 40 && /[а-яА-ЯёЁ]/.test(value);
}

type Change = { path: string; field: string; from: string; to: string };

function walk(
  value: unknown,
  path: string,
  field: string,
  changes: Change[],
  warnings: string[],
): unknown {
  if (typeof value === "string") {
    const index = value.indexOf(" — ");
    if (index === -1) return value;

    if (isRussianCopula(value, index)) {
      warnings.push(`${path} → ${field}: რუსული კოპულა, ხელით გადახედე\n     ${value.slice(0, 90)}`);
      return value;
    }

    const next = value.replace(/ — /g, ", ");
    changes.push({ path, field, from: value, to: next });
    return next;
  }

  if (Array.isArray(value)) {
    return value.map((v, i) => walk(v, path, `${field}[${i}]`, changes, warnings));
  }

  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = walk(v, path, field ? `${field}.${k}` : k, changes, warnings);
    }
    return out;
  }

  return value;
}

async function main() {
  const write = process.argv.includes("--write");
  const db = init();

  const changes: Change[] = [];
  const warnings: string[] = [];
  const updates: Array<{ ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown> }> =
    [];

  for (const name of COLLECTIONS) {
    const snap = await db.collection(name).get();
    for (const docSnap of snap.docs) {
      const path = `${name}/${docSnap.id}`;
      const before = docSnap.data();
      const countBefore = changes.length;
      const after = walk(before, path, "", changes, warnings) as Record<string, unknown>;
      if (changes.length > countBefore) {
        updates.push({ ref: docSnap.ref, data: after });
      }
    }
  }

  if (changes.length === 0) {
    console.log("\n✓ გრძელი ტირე ბაზაში არ მოიძებნა\n");
  } else {
    console.log(`\n${changes.length} ცვლილება:\n`);
    for (const c of changes) {
      console.log(`  ${c.path} → ${c.field}`);
      console.log(`     ${c.to.slice(0, 100)}`);
    }
  }

  if (warnings.length > 0) {
    console.log(`\n⚠ ${warnings.length} შემთხვევა ავტომატურად არ შეიცვალა:\n`);
    for (const w of warnings) console.log(`  ${w}`);
  }

  if (!write) {
    console.log("\n(ჩასაწერად: npm run fix:dashes -- --write)\n");
    return;
  }

  for (const u of updates) await u.ref.set(u.data);
  console.log(`\n✓ ${updates.length} დოკუმენტი განახლდა\n`);
}

main().catch((err) => {
  console.error("❌ ვერ შესრულდა:", err);
  process.exit(1);
});
