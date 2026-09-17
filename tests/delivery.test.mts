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

test("რეგიონები: ყოველთვის დასაზუსტებელი, ნულოვანი თანხით", () => {
  /*
    ⚠ `pending` არ ნიშნავს „უფასოს": `content/legal.ts` §3-ით რეგიონზე
    ღირებულება წონა-გაბარიტით დგინდება და ოპერატორი ათანხმებს.
  */
  for (const region of REGION_IDS) {
    if (region === "tbilisi") continue;

    const big = quoteDelivery(region, 10_000);
    const small = quoteDelivery(region, 10);

    assert.equal(big.pending, true, `${region}: დიდი შეკვეთაც დასაზუსტებელია`);
    assert.equal(big.fee, 0, `${region}: თანხა ჯერ არ ვიცით`);
    assert.equal(small.pending, true, `${region}: პატარა შეკვეთაც`);
  }
});

test("რეგიონი არჩეული არ არის — დასაზუსტებელი", () => {
  const q = quoteDelivery("", 865);
  assert.equal(q.pending, true);
  assert.equal(q.fee, 0);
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
