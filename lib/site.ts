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
