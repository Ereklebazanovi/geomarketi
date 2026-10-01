"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

/**
 * შეკვეთების Excel ექსპორტი პერიოდით — ბუღალტერიისთვის.
 *
 * ⚠ ჩვეულებრივი `<a href>` აქ არ გამოდგება: route `verifyAdmin`-ით
 * ამოწმებს `Authorization` სათაურს, ბმული კი მას ვერ გაგზავნის. ამიტომ
 * `fetch` → blob → დროებითი ბმული.
 *
 * ⚠ თარიღები ბრაუზერის ლოკალური დროითაა (მენეჯერი საქართველოშია), სერვერი
 * კი მათ თბილისის დღეებად კითხულობს — იხ. `lib/order-export.ts`.
 *
 * ⚠ ღილაკი + ჩამოსაშლელი და არა მუდმივი ბლოკი (2026-10-01): ექსპორტი
 * თვეში ერთხელ სჭირდება ბუღალტერს, ბლოკი კი სიის თავში ყოველდღე ეკავა
 * ადგილი და შეკვეთებს ეკრანის ქვემოთ წევდა.
 */

function localDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

type Preset = "last30" | "thisMonth" | "lastMonth";

const PRESETS: Array<{ key: Preset; label: string }> = [
  { key: "last30", label: "ბოლო 30 დღე" },
  { key: "thisMonth", label: "ეს თვე" },
  { key: "lastMonth", label: "წინა თვე" },
];

function presetRange(preset: Preset, now = new Date()): { from: string; to: string } {
  const y = now.getFullYear();
  const m = now.getMonth();

  if (preset === "thisMonth") return { from: localDay(new Date(y, m, 1)), to: localDay(now) };
  if (preset === "lastMonth") {
    /* `new Date(y, m, 0)` — წინა თვის ბოლო დღე, იანვარშიც სწორად */
    return { from: localDay(new Date(y, m - 1, 1)), to: localDay(new Date(y, m, 0)) };
  }
  return { from: localDay(new Date(y, m, now.getDate() - 29)), to: localDay(now) };
}

/** სერვერი სახელს თავად არქმევს; აქ ის მხოლოდ იკითხება, რომ ფორმატი ორ ადგილას არ ეწეროს. */
function fileNameFrom(header: string | null): string {
  return /filename="([^"]+)"/.exec(header ?? "")?.[1] ?? "geomarti-orders.xlsx";
}

type Notice = { tone: "info" | "error"; text: string };

export default function OrdersExport() {
  const { getIdToken } = useAuth();

  /*
    ⚠ ნაგულისხმევი ბოლო 30 დღეა და არა „ეს თვე". თვის პირველ რიცხვებში
    „ეს თვე" ერთ-ორ დღეს ფარავდა და ექსპორტი ცარიელი გამოდიოდა —
    1 ოქტომბერს სწორედ ასე მოხდა.
  */
  const [range, setRange] = useState(() => presetRange("last30"));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  /* გარეთ დაწკაპუნება ან Escape ხურავს */
  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function download() {
    setBusy(true);
    setNotice(null);

    try {
      const token = await getIdToken();
      if (!token) {
        setNotice({ tone: "error", text: "სესია ამოიწურა — შედი თავიდან" });
        return;
      }

      const query = new URLSearchParams(range);
      const res = await fetch(`/api/admin/orders/export?${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setNotice({ tone: "error", text: data?.error ?? "ექსპორტი ვერ შესრულდა" });
        return;
      }

      /*
        ⚠ ცარიელ პერიოდზე ფაილი არ იტვირთება: მხოლოდ სათაურიანი ცხრილი
        შეცდომას ჰგავს. სათაურის არარსებობაზე (ძველი სერვერი) ფაილი მაინც
        ჩამოიტვირთება — ზედმეტი ფრთხილობა ექსპორტს არ უნდა ბლოკავდეს.
      */
      const count = Number(res.headers.get("X-Order-Count") ?? "NaN");
      if (count === 0) {
        setNotice({ tone: "info", text: "ამ პერიოდში შეკვეთა არ არის." });
        return;
      }

      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = fileNameFrom(res.headers.get("Content-Disposition"));
      document.body.appendChild(link);
      link.click();
      link.remove();

      /* ⚠ დაუყოვნებლივ გაუქმებამ ზოგ ბრაუზერში ჩამოტვირთვა შეიძლება შეწყვიტოს */
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      if (Number.isFinite(count)) {
        setNotice({ tone: "info", text: `ჩამოიტვირთა: ${count} შეკვეთა.` });
      }
    } catch {
      setNotice({ tone: "error", text: "ექსპორტი ვერ შესრულდა" });
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "mt-1 block w-full rounded-sm border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-accent";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink shadow-card transition-colors hover:border-border-strong"
      >
        <Download className="h-4 w-4 text-muted" />
        Excel
        <ChevronDown className={`h-4 w-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-md border border-border bg-surface p-4 shadow-card-hover">
          <p className="text-sm font-semibold text-ink">შეკვეთების ექსპორტი</p>
          <p className="mt-0.5 text-xs text-muted">Excel ფაილი ბუღალტერიისთვის</p>

          <div className="mt-3 flex flex-wrap gap-1">
            {PRESETS.map((p) => {
              const active = presetRange(p.key).from === range.from && presetRange(p.key).to === range.to;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    setRange(presetRange(p.key));
                    setNotice(null);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-accent bg-accent-soft text-accent-hover"
                      : "border-border text-muted hover:text-ink"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">
              დან
              <input
                type="date"
                value={range.from}
                max={range.to}
                onChange={(e) => setRange({ ...range, from: e.target.value })}
                className={inputClass}
              />
            </label>
            <label className="text-xs text-muted">
              მდე
              <input
                type="date"
                value={range.to}
                min={range.from}
                onChange={(e) => setRange({ ...range, to: e.target.value })}
                className={inputClass}
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => void download()}
            disabled={busy || !range.from || !range.to}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            ჩამოტვირთვა
          </button>

          {notice && (
            <p className={`mt-2 text-sm ${notice.tone === "error" ? "text-danger" : "text-muted"}`}>
              {notice.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
