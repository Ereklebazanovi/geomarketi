"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useLocale } from "@/lib/locale-context";
import { strings } from "@/lib/ui-strings";

/**
 * შეცდომის საზღვარი საჯარო გვერდებისთვის.
 *
 * ⚠ ამის გარეშე რენდერისას გაჩენილი ნებისმიერი შეცდომა ჩარჩოს ნაგულისხმევ
 * ეკრანს აჩვენებდა — ინგლისურად და ხელახლა ცდის საშუალების გარეშე.
 *
 * `reset()` მხოლოდ ხელახლა ხატავს იმ ნაწილს, რომელიც გატყდა; მთელი გვერდის
 * განახლება არ სჭირდება.
 */
export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { locale } = useLocale();
  const s = strings(locale);

  useEffect(() => {
    // digest სერვერის ლოგში იმავე ჩანაწერს პოულობს — გამართვისთვის ერთადერთი ძაფია
    console.error("[page error]", error.digest ?? "", error.message);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-danger-soft">
        <AlertTriangle className="h-7 w-7 text-danger" />
      </span>

      <h1 className="font-display mt-6 text-2xl text-ink lg:text-3xl">{s.errorPage.title}</h1>
      <p className="mt-3 text-base text-body">{s.errorPage.text}</p>

      <button
        onClick={reset}
        className="mt-7 inline-flex items-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
      >
        <RotateCcw className="h-4 w-4" />
        {s.errorPage.retry}
      </button>
    </div>
  );
}
