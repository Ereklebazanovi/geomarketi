/*
  Service worker — განზრახ მინიმალური.

  ⚠ მაღაზიისთვის აგრესიული ქეშირება საშიშია: ვიზიტორს ძველი ფასი და ძველი
  მარაგი დარჩება. ამიტომ HTML და მონაცემები არასოდეს ქეშირდება.

  რას აკეთებს:
    - ნავიგაციისას ჯერ ქსელს ეკითხება; თუ ქსელი არ არის, ოფლაინის გვერდს აჩვენებს
    - Next-ის უცვლელი სტატიკური ფაილები (/_next/static) ქეშიდან მოდის —
      მათ სახელში hash-ია, ანუ დაძველება შეუძლებელია

  რას განზრახ არ აკეთებს:
    - არ ქეშირებს /api/*-ს (ლიდი და ადმინის ზარები ყოველთვის ქსელით)
    - არ ქეშირებს პროდუქტების გვერდებს
    - არ იღებს push-შეტყობინებებს (მოცულობაში არ არის)
*/

const VERSION = "v1";
const STATIC_CACHE = `gm-static-${VERSION}`;
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.add(OFFLINE_URL)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // ძველი ვერსიის ქეშები იშლება, თორემ ისინი სამუდამოდ დარჩებოდა
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== STATIC_CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/admin")) return;

  // უცვლელი სტატიკა: ქეში ჯერ, თორემ ქსელი
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((res) => {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            return res;
          }),
      ),
    );
    return;
  }

  // ნავიგაცია: ყოველთვის ქსელი, ჩავარდნაზე ოფლაინის გვერდი
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then((hit) => hit ?? Response.error()),
      ),
    );
  }
});
