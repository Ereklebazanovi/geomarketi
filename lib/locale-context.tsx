"use client";

import { createContext, useContext, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LOCALES, type Locale } from "@/types";
import { isLocale } from "@/lib/i18n";

/**
 * ⚠ cookie-ს სახელი proxy.ts-შიც ზუსტად ასეთია.
 * ძველ პროექტში აქ localStorage იწერებოდა, proxy კი cookie-ს კითხულობდა —
 * ანუ არჩეული ენა ახალ ვიზიტზე არასოდეს გამოიყენებოდა. აქ cookie-ს ვწერთ.
 */
const LOCALE_COOKIE = "gm_locale";
const ONE_YEAR = 60 * 60 * 24 * 365;

type LocaleCtx = { locale: Locale; setLocale: (l: Locale) => void };

const LocaleContext = createContext<LocaleCtx>({
  locale: "ka",
  setLocale: () => {},
});

function applyLocaleClass(l: Locale) {
  const html = document.documentElement;
  html.classList.remove("lang-ka", "lang-en", "lang-ru");
  html.classList.add(`lang-${l}`);
  html.lang = l;
}

function persistLocale(l: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=${ONE_YEAR}; SameSite=Lax`;
}

export function LocaleProvider({
  children,
  initialLocale = "ka",
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  const router = useRouter();
  const pathname = usePathname();

  /*
    ლოკალის ერთადერთი წყარო URL-ია (/[locale]/...), ამიტომ ლოკალური state
    საერთოდ არ გვჭირდება — მისი დუბლირება მხოლოდ არასინქრონულობის რისკი იქნებოდა.
    ეფექტი მხოლოდ გარე სისტემებს ასინქრონებს: <html> ატრიბუტები და cookie.
  */
  const locale = initialLocale;

  useEffect(() => {
    applyLocaleClass(locale);
    // URL-ში მოხვედრილი ლოკალი უპირატესია — მასზე ვასწორებთ cookie-საც
    persistLocale(locale);
  }, [locale]);

  const setLocale = (l: Locale) => {
    applyLocaleClass(l);
    persistLocale(l);

    // URL-ის ლოკალის სეგმენტს ვცვლით: /ka/products → /en/products
    const segments = pathname.split("/");
    if (segments.length > 1 && isLocale(segments[1])) {
      segments[1] = l;
      router.push(segments.join("/") || `/${l}`);
    } else {
      router.push(`/${l}${pathname}`);
    }
  };

  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleCtx {
  return useContext(LocaleContext);
}

/** დამხმარე: მიმდინარე ლოკალს ამატებს ნებისმიერ გზას. */
export function useLocalePath() {
  const { locale } = useLocale();
  return (path: string) => `/${locale}${path.startsWith("/") ? path : `/${path}`}`;
}

export { LOCALE_COOKIE, LOCALES };
