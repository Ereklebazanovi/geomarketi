import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * ლოკალის მარშრუტიზაცია.
 *
 * Next.js 16-ში middleware გადარქმეულია proxy-ად და მხოლოდ nodejs runtime-ზე
 * მუშაობს (edge აღარ არის მხარდაჭერილი).
 *
 * ფაილი აპლიკაციის root-შია, `app/`-ის გვერდით — კონვენცია ამას მოითხოვს.
 */

const LOCALES = ["ka", "en", "ru"] as const;
type Locale = (typeof LOCALES)[number];
const DEFAULT_LOCALE: Locale = "ka";

/** სახელი lib/locale-context.tsx-ის LOCALE_COOKIE-ს უნდა ემთხვეოდეს. */
const LOCALE_COOKIE = "gm_locale";

function detectLocale(request: NextRequest): Locale {
  // 1. მომხმარებლის შენახული არჩევანი
  const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
  if (cookie && LOCALES.includes(cookie as Locale)) {
    return cookie as Locale;
  }

  // 2. ბრაუზერის Accept-Language
  const acceptLang = (request.headers.get("accept-language") ?? "").toLowerCase();
  for (const locale of LOCALES) {
    if (acceptLang.includes(locale)) return locale;
  }

  return DEFAULT_LOCALE;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ადმინი და API — ლოკალი არ სჭირდებათ
  if (pathname.startsWith("/admin") || pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  // ლოკალი უკვე გზაშია → ვატარებთ და x-locale header-ს ვამატებთ
  const currentLocale = LOCALES.find(
    (l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`),
  );

  if (currentLocale) {
    const headers = new Headers(request.headers);
    headers.set("x-locale", currentLocale);
    return NextResponse.next({ request: { headers } });
  }

  // ლოკალი არ არის → ვადგენთ და ვამისამართებთ
  const url = request.nextUrl.clone();
  url.pathname = `/${detectLocale(request)}${pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    /*
      Next-ის შიდა გზები, სტატიკური ფაილები და SEO-ს ფაილები გამოტოვებულია.

      ⚠ PWA-ს რესურსები აქ ცხადად უნდა ეწეროს. `icons/*` და `offline.html`
      თავიდან სიაში არ იყო და ლოკალზე გადამისამართდნენ (307): manifest-ის
      ხატულები და ოფლაინის გვერდი ბრაუზერისთვის მიუწვდომელი ხდებოდა და
      ინსტალაცია ჩავარდებოდა. გაფართოებაც (`html`) იმავე მიზეზით დაემატა.

      ⚠ 2026-09-06: იგივე გამეორდა `pdf`-ზე. `/legal/geomarti-terms-ka.pdf`
      307-ით `/ka/legal/...`-ზე მიდიოდა და ხელშეკრულების ჩამოტვირთვა 404-ს
      აბრუნებდა. **ახალი სტატიკური ტიპის დამატებისას ეს სია უნდა შეივსოს**,
      თორემ ფაილი public/-შია და მაინც მიუწვდომელია.
    */
    "/((?!_next/static|_next/image|favicon\\.ico|manifest\\.webmanifest|sw\\.js|icons/|sitemap\\.xml|robots\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|html|pdf)$).*)",
  ],
};
