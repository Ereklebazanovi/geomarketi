"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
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
    "mt-1 block rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-accent";

  return (
    <div className="mb-4 rounded-md border border-border bg-surface p-3">
      <div className="mb-2 flex flex-wrap gap-1">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => {
              setRange(presetRange(p.key));
              setNotice(null);
            }}
            className="rounded-md px-2 py-1 text-xs font-medium text-muted transition-colors hover:bg-surface-alt hover:text-ink"
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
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
        <button
          type="button"
          onClick={() => void download()}
          disabled={busy || !range.from || !range.to}
          className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-alt disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          Excel ჩამოტვირთვა
        </button>
      </div>
      {notice && (
        <p className={`mt-2 text-sm ${notice.tone === "error" ? "text-danger" : "text-muted"}`}>
          {notice.text}
        </p>
      )}
    </div>
  );
}
