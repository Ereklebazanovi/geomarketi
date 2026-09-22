/**
 * მიწოდების საფასურის წესი — სუფთა ლოგიკა, ბაზის გარეშე.
 *
 * გაშვება:  npm test
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { DELIVERY_FACTS } from "../content/delivery-facts.ts";
import { deliveryPaidSeparately, quoteDelivery } from "../lib/delivery.ts";
import { REGION_IDS } from "../types/index.ts";

test("თბილისი: ზღვრიდან ზემოთ უფასოა", () => {
  const q = quoteDelivery("tbilisi", 865);
  assert.equal(q.fee, 0);
  assert.equal(q.pending, false, "თანხა ცნობილია — დასაზუსტებელი არ არის");
});

test("თბილისი: ზუსტად ზღვარზე უკვე უფასოა", () => {
  /*
    ⚠ „150 ₾-დან უფასოა" ზუსტად 150-საც შეიცავს. მკაცრი უტოლობა
    ზღვარზე მდგომ მყიდველს ჩვენსავე დაპირებას დააბრუნებდა.
  */
  const q = quoteDelivery("tbilisi", DELIVERY_FACTS.freeFrom);
  assert.equal(q.fee, 0);
  assert.equal(q.pending, false);
});

test("თბილისი: ზღვრის ქვემოთ სტანდარტული ტარიფი", () => {
  const q = quoteDelivery("tbilisi", DELIVERY_FACTS.freeFrom - 0.01);
  assert.equal(q.fee, DELIVERY_FACTS.tbilisiCost);
  assert.equal(q.pending, false);
});

test("რეგიონები: ოპერატორი ათანხმებს, მაგრამ ქვედა ზღვარი ჩანს", () => {
  /*
    ⚠ `pending` არ ნიშნავს „უფასოს": `content/legal.ts` §3-ით რეგიონზე
    ღირებულება წონა-გაბარიტით დგინდება და ოპერატორი ათანხმებს.

    ⚠ `from` კი ეკრანის მინიშნებაა — „10 ₾-დან" (2026-09-22). მანამდე
    რეგიონში მხოლოდ „დასაზუსტებელი" ეწერებოდა და მყიდველი ჯამს
    საერთოდ ვერ ხედავდა.
  */
  for (const region of REGION_IDS) {
    if (region === "tbilisi") continue;

    const big = quoteDelivery(region, 10_000);
    const small = quoteDelivery(region, 10);

    assert.equal(big.pending, true, `${region}: დიდი შეკვეთაც დასაზუსტებელია`);
    assert.equal(big.fee, 0, `${region}: თანხა ჯამში არ შედის`);
    assert.equal(big.from, DELIVERY_FACTS.regionFrom, `${region}: ქვედა ზღვარი ჩანს`);
    assert.equal(small.pending, true, `${region}: პატარა შეკვეთაც`);
    assert.equal(small.from, DELIVERY_FACTS.regionFrom);
  }
});

test("რეგიონი არჩეული არ არის — ციფრიც არ ჩანს", () => {
  /*
    ⚠ ეს **რეგიონისგან განსხვავებული** მდგომარეობაა და 2026-09-22-მდე
    ერთსა და იმავე ტოტში ჯდებოდა. ადამიანი შეიძლება თბილისში იყოს,
    სადაც 5 ₾-ია ან საერთოდ უფასო — ანუ „10 ₾-დან" აქ ტყუილი იქნებოდა.
  */
  const q = quoteDelivery("", 865);
  assert.equal(q.pending, true);
  assert.equal(q.fee, 0);
  assert.equal(q.from, undefined, "მინიშნებას ვერაფერზე დავაყრდნობთ");
});

test("მსხვილგაბარიტიანი რეგიონში: ციფრი არ ჩნდება", () => {
  /*
    ⚠ `isBulky` სწორედ ის შემთხვევაა, როცა წონა-გაბარიტი ფასს ცვლის.
    „10 ₾-დან" მაცივარზე ბათუმში აშკარად ცრუ მინიშნება იქნებოდა.
  */
  const q = quoteDelivery("adjara", 865, true);
  assert.equal(q.pending, true);
  assert.equal(q.fee, 0);
  assert.equal(q.from, undefined);
});

test("განვადება: მიწოდება ცალკე იხდება, როცა თანხა ნულზე მეტია ან უცნობია", () => {
  /*
    ⚠ ბანკს მხოლოდ საქონლის ღირებულება მიდის და მისი შეცვლა
    გადამისამართების შემდეგ შეუძლებელია — ამიტომ მიწოდება ყოველთვის
    ბანკის გარეთ რჩება.
  */
  assert.equal(deliveryPaidSeparately("installment", quoteDelivery("kakheti", 865)), true);
  assert.equal(deliveryPaidSeparately("installment", quoteDelivery("tbilisi", 100)), true);

  // თბილისში უფასოზე გადასახდელი არაფერია — შეტყობინებაც ზედმეტია
  assert.equal(deliveryPaidSeparately("installment", quoteDelivery("tbilisi", 865)), false);

  // სხვა მეთოდებზე შეტყობინება არ ეხება
  assert.equal(deliveryPaidSeparately("cash_on_delivery", quoteDelivery("kakheti", 865)), false);
  assert.equal(deliveryPaidSeparately("card", quoteDelivery("tbilisi", 100)), false);
});

test("მსხვილგაბარიტიანი: თბილისშიც ოპერატორი ათანხმებს", () => {
  /*
    ⚠ `content/legal.ts` §1 — „მაცივრის, სარეცხი მანქანის, ავეჯისა და
    აუზის მიწოდების პირობები ინდივიდუალურად თანხმდება", რეგიონისგან
    დამოუკიდებლად. 2026-09-21-მდე ასეთი შეკვეთა თბილისში სტანდარტულ
    ტარიფში ხვდებოდა და სხვაობა მაღაზიას რჩებოდა.
  */
  const big = quoteDelivery("tbilisi", 865, true);
  assert.equal(big.pending, true, "უფასოს ზღვარი მსხვილგაბარიტიანს არ ეხება");
  assert.equal(big.fee, 0, "`fee: 0` აქ „ჯერ არ ვიცით“-ია და არა „უფასო“");

  const small = quoteDelivery("tbilisi", 100, true);
  assert.equal(small.pending, true, "5-ლარიანი ტარიფიც არ ეხება");
  assert.equal(small.fee, 0);
});

test("მსხვილგაბარიტიანი: ნაგულისხმევი ჩვეულებრივ ტექნიკას არაფერს უცვლის", () => {
  assert.deepEqual(quoteDelivery("tbilisi", 865, false), quoteDelivery("tbilisi", 865));
  assert.deepEqual(quoteDelivery("tbilisi", 100, false), quoteDelivery("tbilisi", 100));
});

test("მსხვილგაბარიტიანი: განვადებაზე მიწოდება ცალკე რჩება თბილისშიც", () => {
  // მაცივარი 865 ₾-ად: ბანკს მხოლოდ საქონელი მიდის, მიწოდება დასაზუსტებელია
  assert.equal(deliveryPaidSeparately("installment", quoteDelivery("tbilisi", 865, true)), true);
});
