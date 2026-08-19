"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { FirebaseError } from "firebase/app";
import { useAuth } from "@/lib/auth-context";

/** Firebase-ის კოდები ქართულ ტექსტად — ნედლი კოდი მომხმარებელს არ უნდა დაენახოს. */
function errorMessage(err: unknown): string {
  if (err instanceof FirebaseError) {
    switch (err.code) {
      case "auth/invalid-email":
        return "ელფოსტა არასწორია";
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return "ელფოსტა ან პაროლი არასწორია";
      case "auth/too-many-requests":
        return "ბევრი მცდელობა. სცადეთ ცოტა ხანში.";
      case "auth/network-request-failed":
        return "ქსელთან კავშირი ვერ დამყარდა";
      default:
        return "შესვლა ვერ მოხერხდა";
    }
  }
  return "შესვლა ვერ მოხერხდა";
}

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();
  const { signIn, isAdmin, loading } = useAuth();

  // უკვე შესულს ლოგინის გვერდზე აზრი არ აქვს
  useEffect(() => {
    if (!loading && isAdmin) router.replace("/admin/categories");
  }, [isAdmin, loading, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      router.replace("/admin/categories");
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-alt p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-accent">
            <Lock className="h-5 w-5 text-accent-ink" />
          </span>
          <h1 className="mt-4 text-xl font-semibold text-ink">Geo Marti</h1>
          <p className="mt-1 text-sm text-muted">მართვის პანელი</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-lg border border-border bg-surface p-6 shadow-card"
        >
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink">
              ელფოსტა
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-sm border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-accent"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink">
              პაროლი
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-sm border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-accent"
            />
          </div>

          {error && (
            <p className="rounded-sm bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            შესვლა
          </button>
        </form>
      </div>
    </div>
  );
}
