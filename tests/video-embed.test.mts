import { test } from "node:test";
import assert from "node:assert/strict";
import { isFacebookNonVideo, videoEmbed } from "../lib/video-embed.ts";

test("YouTube ჩაშენდება, ოთხივე ფორმით", () => {
  for (const url of [
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://youtu.be/dQw4w9WgXcQ",
    "https://www.youtube.com/shorts/dQw4w9WgXcQ",
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
  ]) {
    assert.deepEqual(videoEmbed(url), {
      provider: "youtube",
      kind: "embed",
      src: "https://www.youtube.com/embed/dQw4w9WgXcQ",
    });
  }
});

test("Facebook-ის ვიდეო ღილაკად ჩანს და არა iframe-ად", () => {
  for (const url of [
    "https://www.facebook.com/watch/?v=1234567890",
    "https://www.facebook.com/geomarti/videos/1234567890/",
    "https://www.facebook.com/geomarti/videos/some-title/1234567890/",
    "https://www.facebook.com/reel/1484976176128041/",
    "https://www.facebook.com/share/r/19y6jdHKsq/",
    "https://www.facebook.com/share/v/AbCdEf123/",
    "https://fb.watch/abcDEF123/",
  ]) {
    const v = videoEmbed(url);
    assert.equal(v?.provider, "facebook", url);
    assert.equal(v?.kind, "link", url);
  }
});

test("http FB ბმული https-ზე გადადის", () => {
  const v = videoEmbed("http://www.facebook.com/reel/1484976176128041");
  assert.equal(v?.kind === "link" && v.href, "https://www.facebook.com/reel/1484976176128041");
});

test("პროფილის/გვერდის ბმული ვიდეო არ არის (2026-11-13-ის 7 პროდუქტი)", () => {
  for (const url of [
    "https://www.facebook.com/profile.php?id=100063949608331",
    "https://www.facebook.com/profile.php?id=100069087101562",
    "https://www.facebook.com/geomarti",
    "https://www.facebook.com/share/1CTzSKu1ML/",
    "https://www.facebook.com/share/p/AbCdEf123/",
    "https://www.facebook.com/geomarti/videos/",
  ]) {
    assert.equal(videoEmbed(url), null, url);
    assert.equal(isFacebookNonVideo(url), true, url);
  }
});

test("უცხო და არასწორი ბმული", () => {
  assert.equal(videoEmbed("https://vimeo.com/123"), null);
  assert.equal(videoEmbed("not a url"), null);
  assert.equal(videoEmbed(""), null);
  assert.equal(videoEmbed("javascript:alert(1)"), null);
  assert.equal(isFacebookNonVideo("https://vimeo.com/123"), false);
  assert.equal(isFacebookNonVideo("https://www.facebook.com/reel/1"), false);
});
