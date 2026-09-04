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
 * ⚠ 2026-09-04: სწორედ ეს „სრული გამოსავალი" გაკეთდა. პროდუქტს,
 * კატეგორიასა და ბლოგპოსტს `loading.tsx` აღარ უდგას თავზე, შემოწმება
 * დინების დაწყებამდე ხდება და სტატუსი ნამდვილი 404-ია. ანუ ეს
 * მეტამონაცემები 404-ის პასუხში აღარ ხატება — Next თვითონ დებს `noindex`-ს.
 *
 * მაშინ რატომ რჩება: `generateMetadata` რაღაცას მაინც უნდა აბრუნებდეს,
 * როცა ჩანაწერი არ არსებობს. და თუ ოდესმე ამ მარშრუტებს ისევ გაუჩნდათ
 * `loading.tsx` (ან Suspense შემოწმებამდე), პასუხი კვლავ 200-ით
 * გაიგზავნება — მაშინ ინდექსაციას სწორედ ეს დახურავს.
 */
export const NOT_FOUND_METADATA = {
  title: "404",
  robots: { index: false, follow: false },
} as const;
