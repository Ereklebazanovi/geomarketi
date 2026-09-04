/**
 * საიტის საჯარო მისამართი.
 *
 * ⚠ `??` აქ საკმარისი არ არის: ის მხოლოდ undefined-ზე ვარდება, ცარიელ
 * სტრიქონზე კი არა. Vercel-ზე ცვლადი შეიძლება არსებობდეს ცარიელი
 * მნიშვნელობით (მაგ. თუ სახელები .env.example-იდან შეიქმნა), და მაშინ
 * `new URL("")` build-ს აგდებდა ERR_INVALID_URL-ით.
 *
 * ბოლო დახრილი ხაზი ჩამოიჭრება, რომ sitemap-ში ორმაგი // არ გაჩნდეს.
 */

const FALLBACK = "https://geomarti.ge";

function resolveSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return FALLBACK;

  const withProtocol = /^https?:\/\//.test(raw) ? raw : `https://${raw}`;

  try {
    // ვალიდურობას აქვე ვამოწმებთ, რომ შეცდომა build-ის შუაში არ ამოხტეს
    new URL(withProtocol);
  } catch {
    return FALLBACK;
  }

  return withProtocol.replace(/\/+$/, "");
}

export const SITE_URL = resolveSiteUrl();

/**
 * არარსებული პროდუქტის/კატეგორიის/დოკუმენტის მეტამონაცემები.
 *
 * ⚠ `noindex` აქ აუცილებელია და არა სურვილისამებრ. `loading.tsx`-ის
 * გამო ეს გვერდები streaming-ით იხატება: HTTP სტატუსი 200-ად იგზავნება
 * მანამ, სანამ `notFound()` გამოიძახება, ანუ Google-ი „რბილ 404-ს" ხედავს
 * (ეკრანზე 404 წერია, კოდი კი 200-ია) და ასეთ მისამართს ინდექსში დებს.
 * გადამოწმებულია 2026-09-04-ს: loading.tsx-ის მოხსნისთანავე სტატუსი
 * 404-ზე ბრუნდება.
 *
 * ჩონჩხის მოხსნა ამის გამო არ ღირს (გაზომილი UX-ია), ამიტომ ინდექსაციას
 * ცხადად ვკეტავთ. სრული გამოსავალი: მონაცემის შემოწმება streaming-ის
 * დაწყებამდე, ანუ `loading.tsx`-ის ნაცვლად გვერდის შიგნით `<Suspense>`
 * მხოლოდ ნელ ნაწილზე.
 */
export const NOT_FOUND_METADATA = {
  title: "404",
  robots: { index: false, follow: false },
} as const;
