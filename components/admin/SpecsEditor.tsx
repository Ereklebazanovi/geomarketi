"use client";

import { useState } from "react";
import { Languages, Loader2, Plus, Trash2 } from "lucide-react";
import type { LocalizedString, ProductSpec } from "@/types";
import { useAuth } from "@/lib/auth-context";

const EMPTY: LocalizedString = { ka: "", en: "", ru: "" };

/**
 * მახასიათებლების ცხრილი (მაგ. "მოცულობა" → "7 კგ").
 *
 * ქართულად ივსება, en/ru ერთი ღილაკით ითარგმნება ყველა სტრიქონისთვის ერთად —
 * თითოეულზე ცალკე დაჭერა 15-მახასიათებლიან პროდუქტზე აუტანელი იქნებოდა.
 */
export default function SpecsEditor({
  value,
  onChange,
}: {
  value: ProductSpec[];
  onChange: (specs: ProductSpec[]) => void;
}) {
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState("");
  const { getIdToken } = useAuth();

  function update(index: number, field: "key" | "value", ka: string) {
    const next = [...value];
    next[index] = { ...next[index], [field]: { ...next[index][field], ka } };
    onChange(next);
  }

  async function translateAll() {
    const filled = value.filter((s) => s.key.ka.trim() || s.value.ka.trim());
    if (filled.length === 0) {
      setError("ჯერ ქართულად შეავსეთ");
      return;
    }

    setError("");
    setTranslating(true);
    try {
      const token = await getIdToken();
      const translate = async (text: string, to: "en" | "ru") => {
        if (!text.trim()) return "";
        const res = await fetch("/api/admin/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ text, from: "ka", to }),
        });
        if (!res.ok) throw new Error("failed");
        const data = await res.json();
        return String(data.translated ?? "");
      };

      const next = await Promise.all(
        value.map(async (spec) => {
          const [keyEn, keyRu, valEn, valRu] = await Promise.all([
            translate(spec.key.ka, "en"),
            translate(spec.key.ka, "ru"),
            translate(spec.value.ka, "en"),
            translate(spec.value.ka, "ru"),
          ]);
          return {
            key: { ...spec.key, en: keyEn, ru: keyRu },
            value: { ...spec.value, en: valEn, ru: valRu },
          };
        }),
      );

      onChange(next);
    } catch {
      setError("თარგმანი ვერ მოხერხდა");
    } finally {
      setTranslating(false);
    }
  }

  const inputClass =
    "w-full rounded-sm border border-border bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-accent";

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-ink">მახასიათებლები</span>
        {value.length > 0 && (
          <button
            type="button"
            onClick={translateAll}
            disabled={translating}
            className="flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft disabled:opacity-60"
          >
            {translating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Languages className="h-3.5 w-3.5" />
            )}
            ყველას თარგმნა
          </button>
        )}
      </div>

      {value.length > 0 && (
        <ul className="mb-2 space-y-2">
          {value.map((spec, index) => (
            <li key={index} className="flex gap-2">
              <input
                type="text"
                placeholder="დასახელება (მაგ. მოცულობა)"
                value={spec.key.ka}
                onChange={(e) => update(index, "key", e.target.value)}
                className={`${inputClass} flex-1`}
              />
              <input
                type="text"
                placeholder="მნიშვნელობა (მაგ. 7 კგ)"
                value={spec.value.ka}
                onChange={(e) => update(index, "value", e.target.value)}
                className={`${inputClass} flex-1`}
              />
              <button
                type="button"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                className="shrink-0 rounded-sm px-2 text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                aria-label="წაშლა"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => onChange([...value, { key: EMPTY, value: EMPTY }])}
        className="flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-sm font-medium text-accent transition-colors hover:bg-accent-soft"
      >
        <Plus className="h-4 w-4" />
        მახასიათებლის დამატება
      </button>

      {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}
    </div>
  );
}
