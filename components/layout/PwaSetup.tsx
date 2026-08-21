"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, X } from "lucide-react";
import { strings } from "@/lib/ui-strings";
import type { Locale } from "@/types";

/**
 * Service worker-ის რეგისტრაცია და დაინსტალირების შეთავაზება.
 *
 * ⚠ Next-ის დოკუმენტაცია `beforeinstallprompt`-ზე აგებულ ღილაკს არ
 * გვირჩევს, რადგან iOS Safari-ზე ეს მოვლენა არ არსებობს. ამიტომ ორი გზაა:
 *
 *   - სადაც მოვლენა არსებობს (Android, Chrome) — ნამდვილი ღილაკი
 *   - iOS-ზე — ინსტრუქცია, რადგან სისტემური გზა სხვა არ არის
 *
 * ბანერი ერთხელ ჩნდება და დახურვა ინახება. ყოველ ვიზიტზე გამოჩენა
 * მაღაზიის საიტზე ხელისშემშლელია.
 */

const DISMISS_KEY = "gm_install_dismissed";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/*
  ⚠ ბრაუზერის მდგომარეობას (iOS-ია თუ არა, უკვე დაინსტალირებულია თუ არა)
  `useSyncExternalStore` კითხულობს და არა effect + setState.

  ორი მიზეზი:
    - effect-ში სინქრონული setState ზედმეტ რენდერს იწვევს (lint-იც კრძალავს)
    - სერვერის სნეპშოტი ცხადად false-ია, ანუ ჰიდრატაციის შეუსაბამობა
      გამორიცხულია: სერვერიც არაფერს ხატავს და კლიენტიც პირველ რენდერზე
*/
const NO_SUBSCRIBE = () => () => {};
const SERVER_FALSE = () => false;

function useBrowserFlag(read: () => boolean): boolean {
  return useSyncExternalStore(NO_SUBSCRIBE, read, SERVER_FALSE);
}

export default function PwaSetup({ locale }: { locale: Locale }) {
  const s = strings(locale);
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const isStandalone = useBrowserFlag(() =>
    window.matchMedia("(display-mode: standalone)").matches,
  );
  const wasDismissed = useBrowserFlag(() => Boolean(localStorage.getItem(DISMISS_KEY)));
  const isIosSafari = useBrowserFlag(() => {
    const ua = navigator.userAgent;
    return /iphone|ipad|ipod/i.test(ua) && /safari/i.test(ua) && !/chrome|crios/i.test(ua);
  });

  // service worker — ბანერისგან დამოუკიდებლად, ყოველთვის
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((err) => {
      console.error("[pwa] service worker ვერ დარეგისტრირდა", err);
    });
  }, []);

  // `beforeinstallprompt` მოვლენაა, ანუ setState აქ callback-შია და არა effect-ის სხეულში
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
    setDeferred(null);
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    dismiss();
  }

  // უკვე დაინსტალირებულს ან უარის მთქმელს შეთავაზება აღარ ეჩვენება
  if (isStandalone || wasDismissed || dismissed) return null;
  if (!deferred && !isIosSafari) return null;

  return (
    <div className="fixed inset-x-3 bottom-3 z-40 rounded-lg border border-border bg-surface p-4 shadow-card-hover sm:left-auto sm:right-4 sm:w-80">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent-soft">
          <Download className="h-4 w-4 text-accent" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{s.pwa.installTitle}</p>
          <p className="mt-0.5 text-xs text-body">
            {deferred ? s.pwa.installText : s.pwa.iosHint}
          </p>

          {deferred && (
            <button
              onClick={install}
              className="mt-3 w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
            >
              {s.pwa.installAction}
            </button>
          )}
        </div>

        <button
          onClick={dismiss}
          className="shrink-0 rounded-md p-1 text-muted transition-colors hover:text-ink"
          aria-label={s.pwa.dismiss}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
