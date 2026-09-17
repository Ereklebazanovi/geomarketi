/**
 * ქართული ნომრის წესები — სუფთა ლოგიკა, ბაზის გარეშე.
 *
 * გაშვება:  npm test
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatGeorgianPhone,
  isValidGeorgianMobile,
  normalizeGeorgianPhone,
  toStoredPhone,
  toTelHref,
} from "../lib/phone.ts";

test("ნორმალიზება: ადამიანის ნაწერი სუფთა ნომრად", () => {
  const cases: Array<[string, string]> = [
    ["555123456", "555123456"],
    ["+995 555 12 34 56", "555123456"],
    ["995555123456", "555123456"],
    ["(555) 12-34-56", "555123456"],
    ["0555123456", "555123456"],
    ["  555 12 34 56  ", "555123456"],
    ["555-12-34-56", "555123456"],
  ];

  for (const [input, expected] of cases) {
    assert.equal(normalizeGeorgianPhone(input), expected, input);
  }
});

test("ნორმალიზება: ზედმეტი ციფრი იჭრება და არ გროვდება", () => {
  /*
    ⚠ სწორედ ეს იცავს „შემთხვევით ზედმეტი ციფრისგან": ველი ცხრა ციფრზე
    ჩერდება და მეათე კლავიშს უბრალოდ აღარ იღებს.
  */
  assert.equal(normalizeGeorgianPhone("5551234567890"), "555123456");
});

test("ნორმალიზება: 995 მხოლოდ მაშინ იჭრება, როცა შემდეგ ზუსტად 9 ციფრია", () => {
  /*
    ⚠ უპირობო მოჭრა `995123456`-ს (თავისთავად ვალიდური ეროვნული ნომერი)
    `123456`-ად აქცევდა — ანუ ჩვენვე გავაფუჭებდით სწორ ჩანაწერს.
  */
  assert.equal(normalizeGeorgianPhone("995123456"), "995123456");
  assert.equal(normalizeGeorgianPhone("995555123456"), "555123456");
});

test("ფორმატი: 3-2-2-2 დაჯგუფება", () => {
  assert.equal(formatGeorgianPhone("555123456"), "555 12 34 56");
});

test("ფორმატი: ნაწილობრივი შეყვანა ყოველ ასოზე მუშაობს", () => {
  const steps: Array<[string, string]> = [
    ["", ""],
    ["5", "5"],
    ["55", "55"],
    ["555", "555"],
    ["5551", "555 1"],
    ["55512", "555 12"],
    ["555123", "555 12 3"],
    ["5551234", "555 12 34"],
    ["55512345", "555 12 34 5"],
    ["555123456", "555 12 34 56"],
  ];

  for (const [input, expected] of steps) {
    assert.equal(formatGeorgianPhone(input), expected, input);
  }
});

test("ვალიდურობა: მხოლოდ ზუსტად 9 ციფრი, პრეფიქსით 5", () => {
  assert.equal(isValidGeorgianMobile("555123456"), true);
  assert.equal(isValidGeorgianMobile("+995 555 12 34 56"), true);

  // ნაკლები
  assert.equal(isValidGeorgianMobile("55512345"), false);
  // ქალაქის ნომერი — კურიერი და ბანკის SMS მასზე არ მუშაობს
  assert.equal(isValidGeorgianMobile("322123456"), false);
  // ცარიელი
  assert.equal(isValidGeorgianMobile(""), false);
  // ასოები
  assert.equal(isValidGeorgianMobile("abcdefghi"), false);
});

test("შენახვა: ერთი და იგივე ადამიანი ერთ ჩანაწერად", () => {
  /*
    ⚠ ამის გარეშე „555 12 34 56" და „+995555123456" ორ სხვადასხვა
    მყიდველად ჩაიწერებოდა და ძებნაც ვერც ერთს ვერ იპოვიდა.
  */
  const written = ["555123456", "+995 555 12 34 56", "0555123456", "(555)12-34-56"];
  const stored = new Set(written.map(toStoredPhone));

  assert.equal(stored.size, 1, "ყველა ვარიანტი ერთსა და იმავე სტრიქონად ინახება");
  assert.equal([...stored][0], "995555123456");
});

test("შენახვა: არასრული ნომერი ქვეყნის კოდს არ იღებს", () => {
  // თორემ `99555512` ვალიდურ ნომერს დაემსგავსებოდა
  assert.equal(toStoredPhone("55512"), "55512");
});

test("tel: ბმული", () => {
  assert.equal(toTelHref("555 12 34 56"), "tel:+995555123456");
  assert.equal(toTelHref(""), "");
});
