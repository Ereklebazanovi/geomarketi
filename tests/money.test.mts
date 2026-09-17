import { test } from "node:test";
import assert from "node:assert/strict";
import { amountsDiffer, fromTetri, roundGel, toTetri } from "../lib/money.ts";

/*
  ⚠ ეს ტესტები ბაზას არ ეხება — სუფთა არითმეტიკაა. სწორედ ამიტომ არსებობს
  `lib/money.ts` ცალკე: ფულის დამრგვალება ერთადერთი ადგილი უნდა იყოს და
  მისი შემოწმება Firestore-ის კვოტას არ უნდა ხარჯავდეს.
*/

test("მცურავი წერტილი ნამდვილად ცურავს", () => {
  /*
    ⚠ ეს ტესტი პირველ რიგში ჩვენს დაშვებას ამოწმებს და არა კოდს.
    თავდაპირველად მაგალითად `19.99 * 3` მქონდა ჩაწერილი — ის ზუსტია.
    ქვემოთ ნამდვილი შემთხვევებია, გაზომილი და არა ნავარაუდევი.
  */
  assert.equal(19.99 * 3, 59.97, "ეს ზუსტია — მაგალითად არ გამოდგება");
  assert.equal(19.99 * 7, 139.92999999999998);
  assert.equal(8.1 * 3, 24.299999999999997);
  assert.equal(4.35 * 100, 434.99999999999994);
});

test("roundGel ასწორებს ნარჩენს", () => {
  assert.equal(roundGel(19.99 * 7), 139.93);
  assert.equal(roundGel(8.1 * 3), 24.3);
  assert.equal(roundGel(0.1 + 0.2), 0.3);
  assert.equal(roundGel(100), 100);
});

test("roundGel არარიცხვს ნულად თვლის", () => {
  assert.equal(roundGel(Number.NaN), 0);
  assert.equal(roundGel(Number.POSITIVE_INFINITY), 0);
});

test("roundGel-ს ცნობილი ზღვარი აქვს სამათწილადიან ფასზე", () => {
  /*
    `1.005 * 100` ორობითში `100.49999999999999`-ია, ანუ პასუხი 1-ია და
    არა 1.01. ეს დოკუმენტირებული ქცევაა და არა ხარვეზი: კატალოგში ფასი
    ორ ათწილადზე მეტი არასოდესაა. ტესტი იმისთვისაა, რომ ვინმემ ეს
    „გასწოროს" და გაუთვალისწინებელი შედეგი მიიღოს.
  */
  assert.equal(roundGel(1.005), 1);
  assert.equal(roundGel(1.015), 1.01);
});

test("toTetri ლარს მთელ თეთრად აქცევს", () => {
  assert.equal(toTetri(60), 6000);
  assert.equal(toTetri(19.99), 1999);
  assert.equal(toTetri(0), 0);
  assert.equal(toTetri(Number.NaN), 0);
});

test("toTetri ერთ თეთრს არ კარგავს", () => {
  /*
    4.35 ₾ სრულიად ჩვეულებრივი ფასია. `Math.trunc`-ით ეს 434 თეთრი
    იქნებოდა — ბანკს ერთი თეთრით ნაკლები მიუვიდოდა, ვიდრე ეკრანზე ეწერა.
  */
  assert.equal(Math.trunc(4.35 * 100), 434, "ასე იქნებოდა trunc-ით");
  assert.equal(toTetri(4.35), 435);
  assert.equal(toTetri(0.1 + 0.2), 30);
});

test("ლარი → თეთრი → ლარი ციკლი არ ცურავს", () => {
  for (const gel of [1, 4.35, 9.99, 59.97, 139.93, 145, 1095.5, 7999.99]) {
    assert.equal(toTetri(gel) / 100, gel);
  }
});

// ── თეთრი → ლარი და თანხების შედარება ──

test("fromTetri თეთრს ლარად აქცევს", () => {
  // ბანკის ცოცხალი პასუხი 2026-09-17: Amount: 20000 = 200 ₾
  assert.equal(fromTetri(20000), 200);
  assert.equal(fromTetri(435), 4.35);
  assert.equal(fromTetri(0), 0);
  assert.equal(fromTetri(Number.NaN), 0);
});

test("ლარი → თეთრი → ლარი ორივე მიმართულებით ზუსტია", () => {
  for (const gel of [1, 4.35, 59.97, 100, 139.93, 200, 12000]) {
    assert.equal(fromTetri(toTetri(gel)), gel);
  }
});

test("amountsDiffer მცურავი წერტილის ნარჩენს არ ითვლის განსხვავებად", () => {
  /*
    ⚠ პირდაპირი `!==` ყალბ გაფრთხილებებს დაგვაყრიდა: ორი ფაქტობრივად
    ტოლი თანხა ორობითში შეიძლება ოდნავ განსხვავდებოდეს.
  */
  assert.equal(amountsDiffer(200, 200), false);
  assert.equal(amountsDiffer(19.99 * 7, 139.93), false);
  assert.equal(amountsDiffer(0.1 + 0.2, 0.3), false);
});

test("amountsDiffer ნამდვილ სხვაობას იჭერს", () => {
  /*
    სწორედ ეს არის ის შემთხვევა, რომლის გამოც შედარება არსებობს:
    ბანკმა 100 ₾ დაარეგისტრირა, ჩვენ კი 200 ₾ ვგულისხმობდით —
    ანუ `price` ხაზის ჯამად წაიკითხა.
  */
  assert.equal(amountsDiffer(100, 200), true);
  assert.equal(amountsDiffer(200, 199.99), true);
});
