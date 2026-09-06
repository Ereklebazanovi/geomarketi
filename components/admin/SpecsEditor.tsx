"use client";

import { useState } from "react";
import { Languages, ListPlus, Loader2, Plus, Trash2 } from "lucide-react";
import type { LocalizedString, ProductSpec } from "@/types";
import { useAuth } from "@/lib/auth-context";
import { parseSpecSheet } from "@/lib/spec-sheet";

const EMPTY: LocalizedString = { ka: "", en: "", ru: "" };

/**
 * მახასიათებლების ცხრილი (მაგ. "მოცულობა" → "7 კგ").
 *
 * ქართულად ივსება, en/ru ერთი ღილაკით ითარგმნება ყველა სტრიქონისთვის ერთად —
 * თითოეულზე ცალკე დაჭერა 15-მახასიათებლიან პროდუქტზე აუტანელი იქნებოდა.
 *
 * „აღწერიდან აგება" იმავე პარსერს იყენებს, რომლითაც საიტი აღწერაში ჩასმულ
 * სიას ცხრილად ხატავს (lib/spec-sheet.ts). განსხვავება პრინციპულია: იქ
 * ჰევრისტიკა მხოლოდ გამოტანაა, აქ კი შედეგი `specs` ველში ნამდვილ მონაცემად
 * ჩაწერს. 2026-09-06-ის მდგომარეობით 37 პროდუქტიდან ამ ველს არც ერთი არ
 * იყენებდა, ტექსტი კი აღწერაში ისმებოდა.
 */
export default function SpecsEditor({
  value,
  onChange,
  description,
}: {
  value: ProductSpec[];
  onChange: (specs: ProductSpec[]) => void;
  /** ქართული აღწერა, საიდანაც მახასიათებლები აიგება */
  description: string;
}) {
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState("");
  /** წინასწარი ხედი: დადასტურებამდე ფორმაში არაფერი იცვლება */
  const [draft, setDraft] = useState<ProductSpec[] | null>(null);
  const { getIdToken } = useAuth();

  function buildFromDescription() {
    setError("");

    const text = description.trim();
    if (!text) {
      setError("ჯერ ქართული აღწერა შეავსეთ");
      return;
    }

    const rows = parseSpecSheet(text).filter((block) => block.kind === "row");
    if (rows.length === 0) {
      setError("აღწერაში მახასიათებლები ვერ ვიპოვე. ტექსტი „სახელი: მნიშვნელობა“ სახით უნდა იყოს");
      return;
    }

    setDraft(
      rows.map((row) => ({
        key: { ka: row.label, en: "", ru: "" },
        value: { ka: row.value, en: "", ru: "" },
      })),
    );
  }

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
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="text-sm font-medium text-ink">მახასიათებლები</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={buildFromDescription}
            className="flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
          >
            <ListPlus className="h-3.5 w-3.5" />
            აღწერიდან აგება
          </button>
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
      </div>

      {/*
        წინასწარი ხედი. პარსერი ჰევრისტიკაა, ანუ შედეგი ყოველთვის სწორი არ
        არის — ადმინმა ჯერ უნდა ნახოს, რას ჩაწერს, და მერე დაეთანხმოს.
      */}
      {draft && (
        <div className="mb-3 rounded-md border border-accent bg-accent-soft p-3">
          <p className="text-sm font-medium text-ink">
            აღწერიდან ამოვიცანი {draft.length} მახასიათებელი
          </p>

          <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-sm bg-surface p-2 text-xs">
            {draft.map((spec, index) => (
              <li key={index} className="flex gap-2">
                <span className="w-2/5 shrink-0 text-muted">{spec.key.ka}</span>
                <span className="text-ink">{spec.value.ka}</span>
              </li>
            ))}
          </ul>

          <p className="mt-2 text-xs text-muted">
            {value.length > 0
              ? `არსებული ${value.length} მახასიათებელი ჩანაცვლდება. `
              : ""}
            აღწერა უცვლელი რჩება: თუ ტექსტს იქვე დატოვებთ, გვერდზე იგივე ცხრილი
            ორჯერ გამოჩნდება. თარგმანი ჩასმის შემდეგ „ყველას თარგმნა“ ღილაკზეა.
          </p>

          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => {
                onChange(draft);
                setDraft(null);
              }}
              className="rounded-sm bg-accent px-3 py-1.5 text-xs font-medium text-accent-ink transition-colors hover:bg-accent-hover"
            >
              ჩასმა
            </button>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="rounded-sm border border-border px-3 py-1.5 text-xs font-medium text-body transition-colors hover:border-border-strong"
            >
              გაუქმება
            </button>
          </div>
        </div>
      )}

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
