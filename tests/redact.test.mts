import { test } from "node:test";
import assert from "node:assert/strict";
import { redactPersonalNumber, REDACTED } from "../lib/payments/credo/redact.ts";

/*
  ⚠ პირადი ნომერი პროვაიდერის საზღვარზე იჭრება, ანუ ჩვენს სისტემაში
  საერთოდ არ შემოდის — ვერც ისტორიაში, ვერც ლოგში, ვერც შეცდომის ანგარიშში.
*/

test("პირადი ნომერი იჭრება ცოცხალი ფორმის პასუხში", () => {
  // დოკუმენტაციის მე-3 გვერდის ფორმა
  const raw =
    '{"status":200,"message":"success","data":2,"info":{"FirstName":"Name","LastName":"Surname","PersonalNumber":"00000000001","Mobile":"595000001"}}';

  const clean = redactPersonalNumber(raw);

  assert.equal(clean.includes("00000000001"), false, "ნომერი აღარ ჩანს");
  assert.ok(clean.includes(`"PersonalNumber":"${REDACTED}"`));
});

test("დანარჩენი ინფორმაცია ხელუხლებელი რჩება", () => {
  /*
    სახელი და მობილური რჩება: განაცხადის შეკვეთასთან დაკავშირება
    მენეჯერს სჭირდება. პირადი ნომერი კი შეკვეთის შესასრულებლად
    არასოდეს გვჭირდება.
  */
  const raw =
    '{"data":2,"info":{"FirstName":"ნინო","LastName":"ბერიძე","PersonalNumber":"01001012345","Mobile":"595000001"}}';

  const clean = redactPersonalNumber(raw);

  assert.ok(clean.includes('"FirstName":"ნინო"'));
  assert.ok(clean.includes('"Mobile":"595000001"'));
  assert.ok(clean.includes('"data":2'));
});

test("ფორმატის ვარიაციები", () => {
  const cases = [
    '{"PersonalNumber": "123"}',
    '{"PersonalNumber":"123"}',
    '{ "personalnumber" : "123" }',
    '{"a":1,"PersonalNumber":"123","b":2}',
  ];

  for (const raw of cases) {
    assert.equal(redactPersonalNumber(raw).includes("123"), false, raw);
  }
});

test("რამდენიმე დამთხვევა ერთ ტექსტში", () => {
  const raw = '[{"PersonalNumber":"111"},{"PersonalNumber":"222"}]';
  const clean = redactPersonalNumber(raw);

  assert.equal(clean.includes("111"), false);
  assert.equal(clean.includes("222"), false);
});

test("არა-JSON პასუხსაც ასუფთავებს", () => {
  /*
    ⚠ სწორედ ამიტომ მუშაობს ფუნქცია ტექსტზე და არა დაპარსულ ობიექტზე:
    ბანკის პასუხი შეიძლება PHP-ის შეცდომა ან HTML გვერდი აღმოჩნდეს,
    ჩვენ კი მაინც ვინახავთ მას.
  */
  const raw = '<br />Fatal error in query: "PersonalNumber":"01001012345" at line 42';
  assert.equal(redactPersonalNumber(raw).includes("01001012345"), false);
});

test("ცარიელი და უწყინარი ტექსტი არ იცვლება", () => {
  assert.equal(redactPersonalNumber(""), "");
  assert.equal(redactPersonalNumber('{"data":2}'), '{"data":2}');
  assert.equal(
    redactPersonalNumber('{"status":404,"message":"no data"}'),
    '{"status":404,"message":"no data"}',
  );
});
