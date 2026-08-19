"use client";

import { useState } from "react";
import { Languages, Loader2 } from "lucide-react";
import type { LocalizedString } from "@/types";
import { useAuth } from "@/lib/auth-context";

/**
 * ka / en / ru ველების ჯგუფი ავტო-თარგმანით.
 *
 * ქართული ივსება ხელით, en და ru — ერთი ღილაკით. თარგმანი მაინც რედაქტირებადია:
 * MyMemory ტექნიკის ტერმინებს ყოველთვის ზუსტად არ თარგმნის.
 */
export default function LocalizedField({
  label,
  value,
  onChange,
  multiline = false,
  required = false,
  placeholder,
}: {
  label: string;
  value: LocalizedString;
  onChange: (next: LocalizedString) => void;
  multiline?: boolean;
  required?: boolean;
  placeholder?: string;
}) {
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState("");
  const { getIdToken } = useAuth();

  async function translate() {
    if (!value.ka.trim()) {
      setError("ჯერ ქართული ტექსტი შეავსეთ");
      return;
    }

    setError("");
    setTranslating(true);
    try {
      const token = await getIdToken();
      const call = async (to: "en" | "ru") => {
        const res = await fetch("/api/admin/translate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ text: value.ka, from: "ka", to }),
        });
        if (!res.ok) throw new Error("translate failed");
        const data = await res.json();
        return String(data.translated ?? "");
      };

      const [en, ru] = await Promise.all([call("en"), call("ru")]);
      onChange({ ...value, en, ru });
    } catch {
      setError("თარგმანი ვერ მოხერხდა. შეავსეთ ხელით.");
    } finally {
      setTranslating(false);
    }
  }

  const inputClass =
    "w-full rounded-sm border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-accent";

  const rows: Array<{ locale: keyof LocalizedString; flag: string }> = [
    { locale: "ka", flag: "ქარ" },
    { locale: "en", flag: "ENG" },
    { locale: "ru", flag: "РУС" },
  ];

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-ink">
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </span>
        <button
          type="button"
          onClick={translate}
          disabled={translating}
          className="flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft disabled:opacity-60"
        >
          {translating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Languages className="h-3.5 w-3.5" />
          )}
          ავტო-თარგმანი
        </button>
      </div>

      <div className="space-y-2">
        {rows.map(({ locale, flag }) => (
          <div key={locale} className="flex gap-2">
            <span className="mt-2 w-8 shrink-0 text-2xs uppercase tracking-wide text-muted">
              {flag}
            </span>
            {multiline ? (
              <textarea
                rows={3}
                required={required && locale === "ka"}
                placeholder={locale === "ka" ? placeholder : undefined}
                value={value[locale]}
                onChange={(e) => onChange({ ...value, [locale]: e.target.value })}
                className={inputClass}
              />
            ) : (
              <input
                type="text"
                required={required && locale === "ka"}
                placeholder={locale === "ka" ? placeholder : undefined}
                value={value[locale]}
                onChange={(e) => onChange({ ...value, [locale]: e.target.value })}
                className={inputClass}
              />
            )}
          </div>
        ))}
      </div>

      {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}
    </div>
  );
}
