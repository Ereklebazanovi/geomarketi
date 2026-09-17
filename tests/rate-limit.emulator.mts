/**
 * გამძლე rate limit — ემულატორზე.
 *
 * გაშვება:  npm run test:emulator
 *
 * ⚠ ტრანზაქციული ქცევა (რბოლა, ფანჯრის ცურვა) მხოლოდ ნამდვილ Firestore-თან
 * მოწმდება. ემულატორი ლოკალურია და პროდაქშენის კვოტას არ ხარჯავს.
 */

import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp, deleteApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { consumeQuota } from "../lib/rate-limit-store.ts";

const PROJECT_ID = "demo-geomarti";
const HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const NOW = new Date(2026, 8, 17, 12, 0, 0).getTime();
const WINDOW = 60_000;

let app: App;
let db: Firestore;

async function wipe() {
  const res = await fetch(
    `http://${HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  if (!res.ok) throw new Error(`ემულატორის გასუფთავება ჩავარდა: ${res.status}`);
}

before(() => {
  process.env.FIRESTORE_EMULATOR_HOST = HOST;
  app = initializeApp({ projectId: PROJECT_ID }, `rl-${randomUUID()}`);
  db = getFirestore(app);
});

after(async () => {
  await deleteApp(app);
});

beforeEach(async () => {
  await wipe();
});

// ────────────────────────────────────────────────────────────

test("ზღვრამდე ყველა ცდა გადის, შემდეგ იბლოკება", async () => {
  const key = "1.2.3.4";

  for (let i = 1; i <= 3; i++) {
    const r = await consumeQuota(db, "orders", key, WINDOW, 3, NOW);
    assert.equal(r.allowed, true, `ცდა ${i}`);
    assert.equal(r.used, i);
  }

  const blocked = await consumeQuota(db, "orders", key, WINDOW, 3, NOW);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.used, 3, "უარყოფილი ცდა არ ითვლება");
});

test("სხვადასხვა გასაღები ერთმანეთს არ ეხება", async () => {
  await consumeQuota(db, "orders", "1.1.1.1", WINDOW, 1, NOW);

  const other = await consumeQuota(db, "orders", "2.2.2.2", WINDOW, 1, NOW);
  assert.equal(other.allowed, true);
});

test("სხვადასხვა კვალი ერთმანეთს არ ეხება", async () => {
  await consumeQuota(db, "orders", "1.1.1.1", WINDOW, 1, NOW);

  const other = await consumeQuota(db, "leads", "1.1.1.1", WINDOW, 1, NOW);
  assert.equal(other.allowed, true, "ერთი გზის ლიმიტი მეორეს არ ხარჯავს");
});

test("ფანჯრის გასვლის შემდეგ კვოტა თავისუფლდება", async () => {
  const key = "3.3.3.3";

  await consumeQuota(db, "orders", key, WINDOW, 1, NOW);
  assert.equal((await consumeQuota(db, "orders", key, WINDOW, 1, NOW)).allowed, false);

  const later = await consumeQuota(db, "orders", key, WINDOW, 1, NOW + WINDOW + 1);
  assert.equal(later.allowed, true, "ძველი ჩანაწერი ფანჯრიდან გავიდა");
  assert.equal(later.used, 1, "მოძველებული ჩანაწერები აღარ ითვლება");
});

test("retryAfterMs უახლოეს გათავისუფლებას აჩვენებს", async () => {
  const key = "4.4.4.4";

  await consumeQuota(db, "orders", key, WINDOW, 1, NOW);
  const blocked = await consumeQuota(db, "orders", key, WINDOW, 1, NOW + 20_000);

  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterMs, WINDOW - 20_000);
});

test("პარალელური მოთხოვნები ზღვარს არ არღვევენ", async () => {
  /*
    ⚠ ეს არის ის შემთხვევა, რომლის გამოც შემოწმებაც და ჩაწერაც ერთ
    ტრანზაქციაშია. ორად გაყოფისას ხუთივე მოთხოვნა ერთსა და იმავე
    თავისუფალ ადგილს დაინახავდა და ყველა გაივლიდა.
  */
  const key = "5.5.5.5";
  const max = 3;

  const results = await Promise.all(
    Array.from({ length: 8 }, () => consumeQuota(db, "orders", key, WINDOW, max, NOW)),
  );

  const allowed = results.filter((r) => r.allowed).length;
  assert.equal(allowed, max, `გატარებული უნდა იყოს ზუსტად ${max}`);
});

test("IP ბაზაში არ ინახება", async () => {
  /*
    გასაღები ჰეშირებულია: ეს დოკუმენტის სახელის უსაფრთხოებაც არის და
    იმის გარანტიაც, რომ ვიზიტორების მისამართები არსად გროვდება.
  */
  const ip = "203.0.113.42";
  await consumeQuota(db, "orders", ip, WINDOW, 5, NOW);

  const snap = await db.collection("rateLimits").get();
  assert.equal(snap.size, 1);

  const doc = snap.docs[0];
  assert.equal(doc.id.includes(ip), false, "მისამართი დოკუმენტის სახელში არ ჩანს");
  assert.equal(JSON.stringify(doc.data()).includes(ip), false, "მისამართი შიგთავსშიც არ ჩანს");
  assert.ok(doc.data().expiresAt, "TTL-ის ველი ჩაწერილია");
});
