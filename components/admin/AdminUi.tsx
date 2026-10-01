"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, Loader2, X } from "lucide-react";
import type { Tone } from "@/lib/admin-labels";

/**
 * პანელის საერთო ელემენტები — შეკვეთები და მოთხოვნები ერთნაირად უნდა
 * გამოიყურებოდეს და ერთნაირად იქცეოდეს.
 *
 * ⚠ მხოლოდ ის, რაც ორ გვერდზე მაინც მეორდება. ერთჯერადი მარკაპი თავის
 * გვერდზე რჩება.
 */

// ── სათაური ──

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold text-ink">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

// ── ფილტრის ჩანართები ──

export type FilterTab<K extends string> = { key: K; label: string; count?: number };

/**
 * ⚠ მობილურზე ჩანართები **ერთ ხაზზე** რჩება და გვერდულად სქროლდება.
 * ადრე ისინი ოთხ ხაზად იშლებოდა და სია ეკრანის ქვემოთ ჩადიოდა.
 */
export function FilterTabs<K extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: readonly FilterTab<K>[];
  value: K | null;
  onChange: (key: K) => void;
}) {
  return (
    <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none]">
      <div role="tablist" className="inline-flex gap-1 rounded-md bg-surface-alt p-1">
        {tabs.map((tab) => {
          const active = tab.key === value;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.key)}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-colors ${
                active ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span
                  className={`min-w-5 rounded-full px-1.5 text-center text-2xs ${
                    active ? "bg-accent-soft text-accent" : "bg-surface text-muted"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── სტატუსის ნიშანი ──

const TONE: Record<Tone, { badge: string; dot: string }> = {
  neutral: { badge: "bg-surface-alt text-body", dot: "bg-muted" },
  accent: { badge: "bg-accent-soft text-accent-hover", dot: "bg-accent" },
  navy: { badge: "bg-ink/5 text-ink", dot: "bg-ink" },
  violet: { badge: "bg-viber/10 text-viber", dot: "bg-viber" },
  success: { badge: "bg-success-soft text-success-strong", dot: "bg-success" },
  warning: { badge: "bg-warning-soft text-warning", dot: "bg-warning" },
  danger: { badge: "bg-danger-soft text-danger", dot: "bg-danger" },
  muted: { badge: "bg-surface-alt text-muted", dot: "bg-border-strong" },
};

export function Badge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const t = TONE[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-2xs font-medium ${t.badge}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${t.dot}`} />
      {children}
    </span>
  );
}

// ── ცარიელი მდგომარეობა ──

export function EmptyState({
  icon: Icon,
  title,
  hint,
}: {
  icon: LucideIcon;
  title: string;
  hint?: string;
}) {
  return (
    <div className="rounded-md border border-dashed border-border-strong bg-surface px-6 py-14 text-center">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface-alt">
        <Icon className="h-5 w-5 text-muted" />
      </span>
      <p className="mt-3 text-sm font-medium text-ink">{title}</p>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

// ── დადასტურების ფანჯარა ──

/**
 * ⚠ `confirm()`-ის ნაცვლად. ბრაუზერის ფანჯარა ტექსტს ვერ აფორმებს,
 * მობილურზე ზოგჯერ საერთოდ იბლოკება და — რაც მთავარია — ვერ მოითხოვს,
 * რომ ადამიანმა **აკრიფოს**, რას შლის. სამუდამო წაშლისთვის ეს ერთი
 * წამით შეყოვნება სწორედ ის ბარიერია, რომელიც შემთხვევით დაწკაპუნებას
 * აჩერებს.
 */
type ConfirmDialogProps = {
  open: boolean;
  title: string;
  children?: React.ReactNode;
  confirmLabel: string;
  /** თუ მითითებულია, ღილაკი მანამ არ ირთვება, სანამ ზუსტად ეს ტექსტი არ აიკრიფება */
  requireText?: string;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
};

/**
 * ⚠ შიგთავსი ცალკე კომპონენტია, რომ ყოველ გახსნაზე თავიდან დაიმონტაჟოს:
 * სხვაგვარად წინა გახსნისას აკრეფილი ნომერი ველში დარჩებოდა და
 * შემდეგ შეკვეთაზე ღილაკი უკვე ჩართული დახვდებოდა.
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  return props.open ? <ConfirmDialogBody {...props} /> : null;
}

function ConfirmDialogBody({
  title,
  children,
  confirmLabel,
  requireText,
  busy = false,
  error = "",
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    (requireText ? inputRef.current : cancelRef.current)?.focus();
  }, [requireText]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const ready = !requireText || typed.trim().toUpperCase() === requireText.toUpperCase();

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div
        className="absolute inset-0 bg-ink/40"
        onClick={() => {
          if (!busy) onClose();
        }}
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full max-w-md rounded-lg bg-surface p-5 shadow-modal"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="დახურვა"
          className="absolute right-3 top-3 rounded-sm p-1 text-muted hover:bg-surface-alt hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-soft">
            <AlertTriangle className="h-5 w-5 text-danger" />
          </span>
          <div className="min-w-0 pr-6">
            <h2 id={titleId} className="text-base font-semibold text-ink">
              {title}
            </h2>
            {children && <div className="mt-1 text-sm text-body">{children}</div>}
          </div>
        </div>

        {requireText && (
          <label className="mt-4 block text-sm text-body">
            დასადასტურებლად აკრიფე <span className="font-mono font-semibold text-ink">{requireText}</span>
            <input
              ref={inputRef}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && ready && !busy) onConfirm();
              }}
              autoComplete="off"
              spellCheck={false}
              className="mt-1.5 block w-full rounded-sm border border-border-strong bg-surface px-3 py-2 font-mono text-sm text-ink outline-none focus:border-danger"
            />
          </label>
        )}

        {error && <p className="mt-3 rounded-sm bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-md border border-border px-4 py-2 text-sm font-medium text-body transition-colors hover:bg-surface-alt disabled:opacity-60"
          >
            გაუქმება
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!ready || busy}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-danger px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
