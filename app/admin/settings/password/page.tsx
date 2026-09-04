"use client";

import { useState } from "react";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { KeyRound, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

/**
 * საკუთარი პაროლის შეცვლა.
 *
 * ⚠ ეს გვერდი 2026-09-04-ს დაემატა და მიზეზი პრაქტიკულია: პანელის
 * გადაცემისას პირველ პაროლს დეველოპერი აყენებს და მესენჯერით აგზავნის.
 * მანამდე მისი შეცვლა მხოლოდ ტერმინალიდან შეიძლებოდა
 * (`npm run create:admin -- ... --set-password`), ანუ კლიენტს საკუთარი
 * პაროლის განახლება საერთოდ არ შეეძლო და გაგზავნილი პაროლი სამუდამოდ
 * რჩებოდა ძალაში.
 *
 * ⚠ სერვერული route განზრახ არ გვჭირდება: `updatePassword` კლიენტის SDK-ს
 * ფუნქციაა და შესულ მომხმარებელზე მუშაობს. ასე `firebase-admin/auth`-საც
 * ვერიდებით, რომელიც Vercel-ზე ისედაც არ იტვირთება.
 *
 * ⚠ `reauthenticateWithCredential` აუცილებელია: Firebase პაროლის შეცვლას
 * ძველ სესიაზე უარყოფს (`auth/requires-recent-login`). მიმდინარე პაროლის
 * მოთხოვნა ამას აგვარებს და ერთდროულად იმასაც ამოწმებს, რომ კლავიატურასთან
 * მართლა ანგარიშის მფლობელი ზის.
 */

const MIN_PASSWORD = 8;

function errorMessage(err: unknown): string {
  if (err instanceof FirebaseError) {
    switch (err.code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
        return "მიმდინარე პაროლი არასწორია";
      case "auth/weak-password":
        return "ახალი პაროლი ძალიან სუსტია";
      case "auth/too-many-requests":
        return "ბევრი მცდელობა. სცადეთ ცოტა ხანში.";
      case "auth/requires-recent-login":
        return "სესია ძველია. გამოდით და ხელახლა შედით.";
      default:
        return "პაროლი ვერ შეიცვალა";
    }
  }
  return "პაროლი ვერ შეიცვალა";
}

export default function AdminPasswordPage() {
  const { user } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setDone(false);

    if (next.length < MIN_PASSWORD) {
      setError(`ახალი პაროლი უნდა იყოს მინიმუმ ${MIN_PASSWORD} სიმბოლო`);
      return;
    }
    if (next !== repeat) {
      setError("ახალი პაროლები არ ემთხვევა");
      return;
    }
    if (next === current) {
      setError("ახალი პაროლი ძველის იდენტურია");
      return;
    }
    if (!user?.email) {
      setError("სესია ვერ მოიძებნა. გამოდით და ხელახლა შედით.");
      return;
    }

    setSaving(true);
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current));
      await updatePassword(user, next);
      setCurrent("");
      setNext("");
      setRepeat("");
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-sm border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-accent";

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-xl font-semibold text-ink">პაროლის შეცვლა</h1>
      <p className="mt-1 text-sm text-muted">
        {user?.email ? `ანგარიში: ${user.email}` : "ანგარიში"}
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-4 rounded-lg border border-border bg-surface p-5"
      >
        <div>
          <label htmlFor="current" className="mb-1.5 block text-sm font-medium text-ink">
            მიმდინარე პაროლი
          </label>
          <input
            id="current"
            type="password"
            required
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="next" className="mb-1.5 block text-sm font-medium text-ink">
            ახალი პაროლი
          </label>
          <input
            id="next"
            type="password"
            required
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className={inputClass}
          />
          <p className="mt-1 text-xs text-muted">
            მინიმუმ {MIN_PASSWORD} სიმბოლო. სჯობს რამდენიმე სიტყვა ერთად, ვიდრე მოკლე და რთული
          </p>
        </div>

        <div>
          <label htmlFor="repeat" className="mb-1.5 block text-sm font-medium text-ink">
            გაიმეორეთ ახალი პაროლი
          </label>
          <input
            id="repeat"
            type="password"
            required
            autoComplete="new-password"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
            className={inputClass}
          />
        </div>

        {error && <p className="rounded-sm bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        {done && (
          <p className="rounded-sm bg-success-soft px-3 py-2 text-sm text-success">
            პაროლი შეიცვალა. შემდეგ შესვლაზე უკვე ახალი დაგჭირდებათ.
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          შენახვა
        </button>
      </form>
    </div>
  );
}
