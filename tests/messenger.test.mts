import { test } from "node:test";
import assert from "node:assert/strict";
import { messengerHref, messengerPageId } from "../lib/messenger.ts";
import { isValidPersonalId, normalizePersonalId } from "../lib/personal-id.ts";

test("ციფრული ID და მომხმარებლის სახელი უცვლელად რჩება", () => {
  assert.equal(messengerPageId("100079979327163"), "100079979327163");
  assert.equal(messengerPageId("  geomarti "), "geomarti");
});

test("ბრაუზერიდან ჩასმული ბმულიდან ID ამოიღება", () => {
  assert.equal(
    messengerPageId("https://www.facebook.com/profile.php?id=100079979327163&rdid=x"),
    "100079979327163",
  );
  assert.equal(messengerPageId("https://facebook.com/geomarti/"), "geomarti");
  assert.equal(messengerPageId("facebook.com/geomarti"), "geomarti");
  assert.equal(messengerPageId("https://m.me/geomarti"), "geomarti");
  assert.equal(
    messengerPageId("https://www.facebook.com/people/Geomart/100079979327163/"),
    "100079979327163",
  );
});

test("share ბმული და უცხო დომენი ცარიელს აბრუნებს", () => {
  // ⚠ share-ში ID არ წერია, მხოლოდ გადამისამართება იცის
  assert.equal(messengerPageId("https://www.facebook.com/share/1CTzSKu1ML/"), "");
  assert.equal(messengerPageId("https://example.com/geomarti"), "");
  assert.equal(messengerPageId(""), "");
});

test("Messenger-ის ბმული ტექსტს კოდირებით ატარებს", () => {
  const href = messengerHref("100079979327163", "გამარჯობა!\n599 ₾");
  const url = new URL(href);
  assert.equal(url.hostname, "m.me");
  assert.equal(url.pathname, "/100079979327163");
  assert.equal(url.searchParams.get("text"), "გამარჯობა!\n599 ₾");
});

test("პირადი ნომერი: მხოლოდ 11 ციფრი", () => {
  assert.equal(isValidPersonalId("01234567890"), true);
  assert.equal(isValidPersonalId("0123456789"), false);
  assert.equal(isValidPersonalId("012345678901"), false);
  assert.equal(isValidPersonalId("0123456789a"), false);
  assert.equal(normalizePersonalId("012 345-678 901 2"), "01234567890");
});
