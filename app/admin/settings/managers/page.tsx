"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

/**
 * მენეჯერების მართვა.
 *
 * ⚠ ყველაფერი `/api/admin/managers`-ზე გადის და არა კლიენტის SDK-ზე:
 * `admins` კოლექციაზე Firestore-ის წესები ჩაწერას სრულად კრძალავს, ხოლო
 * წაკითხვას მხოლოდ საკუთარ დოკუმენტზე უშვებს. სწორედ ეს იცავს იმისგან,
 * რომ ნებისმიერმა დარეგისტრირებულმა თავს ადმინობა მიანიჭოს.
 *
 * წვდომის მოხსნა ანგარიშს არ შლის — მხოლოდ უფლებას ხსნის.
 */

type Manager = { uid: string; email: string; createdAt: number | null };

function formatDate(ms: number | null): string {
  if (!ms) return "";
  return new Intl.DateTimeFormat("ka-GE", { dateStyle: "medium" }).format(new Date(ms));
}

export default function ManagersPage() {
  const { getIdToken } = useAuth();

  const [managers, setManagers] = useState<Manager[]>([]);
  const [currentUid, setCurrentUid] = useState("");
  const [loading, setLoading] = useState(true);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyUid, setBusyUid] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const request = useCallback(
    async (method: string, body?: unknown) => {
      const token = await getIdToken();
      if (!token) throw new Error("ავტორიზაცია ვერ მოხერხდა");

      const res = await fetch("/api/admin/managers", {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "მოთხოვნა ვერ შესრულდა");
      return data;
    },
    [getIdToken],
  );

  const load = useCallback(async () => {
    try {
      const data = await request("GET");
      setManagers(data.managers ?? []);
      setCurrentUid(data.currentUid ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "სია ვერ ჩაიტვირთა");
    } finally {
      setLoading(false);
    }
  }, [request]);

  /*
    ⚠ `cancelled` დროშა აუცილებელია: მოთხოვნის დაბრუნებამდე გვერდი
    შეიძლება დაიხუროს და მაშინ setState უკვე მოხსნილ კომპონენტზე
    გამოიძახებოდა.
  */
  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        const data = await request("GET");
        if (cancelled) return;
        setManagers(data.managers ?? []);
        setCurrentUid(data.currentUid ?? "");
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "სია ვერ ჩაიტვირთა");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [request]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const data = await request("POST", { email, password });
      setNotice(
        data.created
          ? `${email} დაემატა და ანგარიში შეიქმნა`
          : `${email}-ს წვდომა მიენიჭა (ანგარიში უკვე არსებობდა)`,
      );
      setEmail("");
      setPassword("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "დამატება ვერ მოხერხდა");
    } finally {
      setSaving(false);
    }
  }

  async function remove(manager: Manager) {
    if (!confirm(`მოვუხსნათ წვდომა: ${manager.email}?`)) return;
    setError("");
    setNotice("");
    setBusyUid(manager.uid);
    try {
      await request("DELETE", { uid: manager.uid });
      setNotice(`${manager.email}-ს წვდომა მოეხსნა`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "წაშლა ვერ მოხერხდა");
    } finally {
      setBusyUid("");
    }
  }

  const fieldClass =
    "w-full rounded-md border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-accent";

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-5">
        <h1 className="text-xl font-semibold text-ink">მენეჯერები</h1>
        <p className="mt-1 text-sm text-muted">
          ვის აქვს მართვის პანელზე წვდომა. წვდომის მოხსნა ანგარიშს არ შლის.
        </p>
      </header>

      <form onSubmit={add} className="mb-6 rounded-lg border border-border bg-surface p-5">
        <h2 className="mb-4 text-sm font-semibold text-ink">ახალი მენეჯერი</h2>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="m-email" className="mb-1.5 block text-sm font-medium text-ink">
              ელფოსტა
            </label>
            <input
              id="m-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="manager@geomarti.ge"
              className={fieldClass}
            />
          </div>

          <div>
            <label htmlFor="m-password" className="mb-1.5 block text-sm font-medium text-ink">
              საწყისი პაროლი
            </label>
            <input
              id="m-password"
              type="text"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="მინიმუმ 8 სიმბოლო"
              className={fieldClass}
            />
          </div>
        </div>

        <p className="mt-2 text-xs text-muted">
          პაროლი ღიად ჩანს, რომ მენეჯერს გადასცე. თუ ანგარიში უკვე არსებობს, პაროლი არ
          შეიცვლება და მხოლოდ წვდომა მიენიჭება.
        </p>

        <button
          type="submit"
          disabled={saving}
          className="mt-4 flex items-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          დამატება
        </button>
      </form>

      {error && (
        <p className="mb-4 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>
      )}
      {notice && (
        <p className="mb-4 rounded-md bg-success-soft px-3 py-2 text-sm text-success">{notice}</p>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      ) : (
        <ul className="space-y-2">
          {managers.map((manager) => {
            const isSelf = manager.uid === currentUid;
            return (
              <li
                key={manager.uid}
                className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent-soft">
                  <ShieldCheck className="h-4 w-4 text-accent" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {manager.email || manager.uid}
                    {isSelf && <span className="ml-2 text-xs text-muted">(თქვენ)</span>}
                  </p>
                  {manager.createdAt && (
                    <p className="text-xs text-muted">დაემატა: {formatDate(manager.createdAt)}</p>
                  )}
                </div>

                {/* საკუთარ თავს წვდომას ვერავინ მოიხსნის — სერვერზეც იგივე წესია */}
                {!isSelf && (
                  <button
                    onClick={() => remove(manager)}
                    disabled={busyUid === manager.uid}
                    className="shrink-0 rounded-md p-2 text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-60"
                    aria-label="წვდომის მოხსნა"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
