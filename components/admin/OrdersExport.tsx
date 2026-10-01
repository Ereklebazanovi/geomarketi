"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

/**
 * შეკვეთების CSV ექსპორტი პერიოდით — ბუღალტერიისთვის.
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

/** სერვერი სახელს თავად არქმევს; აქ ის მხოლოდ იკითხება, რომ ფორმატი ორ ადგილას არ ეწეროს. */
function fileNameFrom(header: string | null): string {
  return /filename="([^"]+)"/.exec(header ?? "")?.[1] ?? "geomarti-orders.csv";
}

export default function OrdersExport() {
  const { getIdToken } = useAuth();

  /* ნაგულისხმევად მიმდინარე თვე — ბუღალტერია თვეებით ითვლის */
  const [from, setFrom] = useState(() => {
    const now = new Date();
    return localDay(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [to, setTo] = useState(() => localDay(new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);

    try {
      const token = await getIdToken();
      if (!token) {
        setError("სესია ამოიწურა — შედი თავიდან");
        return;
      }

      const query = new URLSearchParams({ from, to });
      const res = await fetch(`/api/admin/orders/export?${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "ექსპორტი ვერ შესრულდა");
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
    } catch {
      setError("ექსპორტი ვერ შესრულდა");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-4 rounded-md border border-border bg-surface p-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-muted">
          დან
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1 block rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-accent"
          />
        </label>
        <label className="text-xs text-muted">
          მდე
          <input
            type="date"
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value)}
            className="mt-1 block rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-accent"
          />
        </label>
        <button
          type="button"
          onClick={() => void download()}
          disabled={busy || !from || !to}
          className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-alt disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          CSV ექსპორტი
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
