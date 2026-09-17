import type { LocalizedString, RegionId } from "@/types";

/**
 * მიწოდების რეგიონების დასახელებები.
 *
 * ⚠ რატომ არის სახელი და იდენტიფიკატორი გაყოფილი: ბაზაში `RegionId` იწერება
 * (`types/index.ts` → `RegionId`), ეკრანზე კი ეს ტექსტი ჩანს. თუ ჩამოსაშლელი
 * პირდაპირ სახელს ჩაწერდა, რუსულად გაფორმებული შეკვეთა „Тбилиси“-ს
 * შეინახავდა, ქართულად გაფორმებული კი „თბილისს“ — და რეგიონული ანალიტიკა,
 * რომლის გამოც ეს ველი საერთოდ არსებობს, ორ სვეტად გაიხლიჩებოდა.
 *
 * ⚠ თანმიმდევრობა შემთხვევითი არ არის: თბილისი პირველია, რადგან შეკვეთების
 * უმეტესობა იქიდან მოდის და სიის ბოლოში ძებნა ზედმეტი ნაბიჯია. დანარჩენი
 * ანბანურადაა ქართულად.
 *
 * ⚠ სია `REGION_IDS`-ს უნდა ფარავდეს სრულად. ახალი რეგიონის დამატებისას
 * TypeScript თავად იტყვის, თუ აქ დაგავიწყდა — `Record<RegionId, ...>`
 * ნაწილობრივ შევსებას არ დაუშვებს.
 */
export const REGION_NAMES: Record<RegionId, LocalizedString> = {
  tbilisi: { ka: "თბილისი", en: "Tbilisi", ru: "Тбилиси" },
  adjara: { ka: "აჭარა", en: "Adjara", ru: "Аджария" },
  guria: { ka: "გურია", en: "Guria", ru: "Гурия" },
  imereti: { ka: "იმერეთი", en: "Imereti", ru: "Имеретия" },
  kakheti: { ka: "კახეთი", en: "Kakheti", ru: "Кахетия" },
  "kvemo-kartli": { ka: "ქვემო ქართლი", en: "Kvemo Kartli", ru: "Квемо-Картли" },
  "mtskheta-mtianeti": {
    ka: "მცხეთა-მთიანეთი",
    en: "Mtskheta-Mtianeti",
    ru: "Мцхета-Мтианети",
  },
  "racha-lechkhumi": {
    ka: "რაჭა-ლეჩხუმი და ქვემო სვანეთი",
    en: "Racha-Lechkhumi and Kvemo Svaneti",
    ru: "Рача-Лечхуми и Нижняя Сванетия",
  },
  "samegrelo-zemo-svaneti": {
    ka: "სამეგრელო-ზემო სვანეთი",
    en: "Samegrelo-Zemo Svaneti",
    ru: "Мегрелия-Верхняя Сванетия",
  },
  "samtskhe-javakheti": {
    ka: "სამცხე-ჯავახეთი",
    en: "Samtskhe-Javakheti",
    ru: "Самцхе-Джавахети",
  },
  "shida-kartli": { ka: "შიდა ქართლი", en: "Shida Kartli", ru: "Шида-Картли" },
};
