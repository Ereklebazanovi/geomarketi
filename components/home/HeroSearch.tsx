"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { strings } from "@/lib/ui-strings";
import type { Locale } from "@/types";

/**
 * ძებნა ჰეროს ქვეშ, მხოლოდ მობილურზე.
 *
 * ⚠ დესკტოპზე ძებნის ველი ნავიგაციაშია, მობილურზე კი მხოლოდ იკონი იყო —
 * ანუ პირველ ეკრანზე ვიზიტორს ძებნის შესაძლებლობა არ უჩანდა და მოქმედების
 * დასაწყებად სქროლი სჭირდებოდა.
 */
export default function HeroSearch({ locale }: { locale: Locale }) {
  const [term, setTerm] = useState("");
  const router = useRouter();
  const s = strings(locale);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = term.trim();
    if (q) router.push(`/${locale}/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <form onSubmit={submit} className="lg:hidden">
      <div className="flex overflow-hidden rounded-md border border-border bg-surface transition-colors focus-within:border-accent">
        <input
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder={s.home.searchHero}
          className="min-w-0 flex-1 bg-surface px-4 py-3 text-sm text-ink outline-none"
        />
        <button
          type="submit"
          className="flex items-center bg-ink px-4 text-white transition-colors hover:bg-accent"
          aria-label={s.nav.search}
        >
          <Search className="h-5 w-5" />
        </button>
      </div>
    </form>
  );
}
