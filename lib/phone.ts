/**
 * ქართული ტელეფონის ნომერი — **Firestore-ის და React-ის გარეშე**.
 *
 * ⚠ ფაილი სუფთაა და შედარებით იმპორტებს იყენებს, რომ `node --test`-მა
 * პირდაპირ შეძლოს მისი ჩატვირთვა — იგივე წესი, რაც `lib/cart-rules.ts`-ს
 * და `lib/money.ts`-ს აქვს.
 *
 * ⚠ ერთი წყარო კლიენტისთვისაც და სერვერისთვისაც. ფორმის ვალიდაცია
 * მხოლოდ კლიენტზე თეატრია: `POST /api/orders`-ს ფორმის გვერდის ავლითაც
 * გამოიძახებენ. ორივე მხარე ამ ფაილს ეყრდნობა, ანუ წესი ჩუმად ვერ
 * დაშორდება.
 */

/** ქვეყნის კოდი — ინტერფეისში ჩაკეტილია და მომხმარებელი მას არ წერს. */
export const GE_COUNTRY_CODE = "995";

/** ეროვნული ნომრის სიგრძე ქვეყნის კოდის გარეშე. */
export const GE_PHONE_DIGITS = 9;

/**
 * მობილურის პირველი ციფრი.
 *
 * ⚠ **მხოლოდ მობილური და არა ქალაქის ნომერი.** სამივე მხარეს მობილური
 * სჭირდება: კურიერი რეკავს, ბანკი განაცხადზე SMS-ს აგზავნის, ოპერატორი
 * მიწოდებას ათანხმებს. ქალაქის ნომერზე (`3…`) ეს სამივე ვერ მუშაობს.
 *
 * ⚠ თუ ოდესმე გადაწყდება ქალაქის ნომრების დაშვებაც, საკმარისია ამ
 * მასივში `"3"`-ის დამატება — სხვა ფაილს ხელი არ უნდა ახლოს.
 */
export const GE_MOBILE_PREFIXES: readonly string[] = ["5"];

/** მხოლოდ ციფრები. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * ნებისმიერი ჩანაწერიდან — სუფთა ეროვნული ნომერი.
 *
 * ამუშავებს იმას, რასაც ადამიანი რეალურად წერს ან აკოპირებს:
 * `+995 555 12 34 56`, `995555123456`, `(555) 12-34-56`, `0555123456`.
 *
 * ⚠ `995`-ის მოჭრა მხოლოდ მაშინ, როცა შემდეგ ზუსტად 9 ციფრი რჩება.
 * უპირობო მოჭრა `995123456`-ს (თეორიულად ვალიდური ეროვნული ნომერი)
 * `123456`-ად აქცევდა.
 *
 * ⚠ წამყვანი `0` ასევე იჭრება: ქართულ ჩვევაში `0555…` ხშირია, თუმცა
 * საერთაშორისო ფორმატში ის ზედმეტია.
 */
export function normalizeGeorgianPhone(value: string): string {
  let digits = digitsOnly(value);

  if (digits.startsWith(GE_COUNTRY_CODE) && digits.length === GE_COUNTRY_CODE.length + GE_PHONE_DIGITS) {
    digits = digits.slice(GE_COUNTRY_CODE.length);
  }

  if (digits.length === GE_PHONE_DIGITS + 1 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  return digits.slice(0, GE_PHONE_DIGITS);
}

/**
 * ეკრანზე საჩვენებელი ფორმა: `555 12 34 56`.
 *
 * ⚠ დაჯგუფება 3-2-2-2-ია და არა 3-3-3. ასე წერენ ქართულ ნომრებს
 * ვიზიტკარტებზე, ოპერატორების საიტებზე და თავად კრედოს ფორმაშიც —
 * უცხო დაჯგუფება ადამიანს აიძულებდა ციფრი ციფრობით შეედარებინა.
 *
 * ⚠ ნაწილობრივ შეყვანასაც ამუშავებს: ფუნქცია ყოველ ასოზე იძახება,
 * სანამ ნომერი ჯერ სრული არ არის.
 */
export function formatGeorgianPhone(value: string): string {
  const d = normalizeGeorgianPhone(value);
  if (d.length <= 3) return d;

  const groups = [d.slice(0, 3), d.slice(3, 5), d.slice(5, 7), d.slice(7, 9)];
  return groups.filter(Boolean).join(" ");
}

/** მობილურია თუ არა — ზუსტად 9 ციფრი და დაშვებული პრეფიქსი. */
export function isValidGeorgianMobile(value: string): boolean {
  const d = normalizeGeorgianPhone(value);
  return d.length === GE_PHONE_DIGITS && GE_MOBILE_PREFIXES.some((p) => d.startsWith(p));
}

/**
 * შესანახი ფორმა — `995555123456`.
 *
 * ⚠ ბაზაში ყოველთვის ერთი და იგივე სახე ინახება, დამოკიდებულების გარეშე
 * იმაზე, ვინ როგორ აკრიფა. სხვაგვარად ერთი და იგივე ადამიანი ორ
 * სხვადასხვა ჩანაწერად გამოჩნდებოდა და ძებნაც ვერ იპოვიდა.
 */
export function toStoredPhone(value: string): string {
  const d = normalizeGeorgianPhone(value);
  return d.length === GE_PHONE_DIGITS ? `${GE_COUNTRY_CODE}${d}` : d;
}

/** ბმულისთვის — `tel:+995555123456`. */
export function toTelHref(value: string): string {
  const stored = toStoredPhone(value);
  return stored ? `tel:+${stored}` : "";
}
