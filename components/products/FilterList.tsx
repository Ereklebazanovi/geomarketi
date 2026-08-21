"use client";

import { useState } from "react";

/**
 * ფილტრის ერთი ჯგუფი: ხილული სია რაოდენობებით.
 *
 * ⚠ რატომ არა `<select>`: ბრენდები 38-ია და კატეგორიები 19. ჩამოსაშლელში
 * ვიზიტორი ვერ ხედავს, რომელ ვარიანტს რამდენი პროდუქტი აქვს და რომელი
 * დააბრუნებს ცარიელ შედეგს. მობილურზე კი ნატიური რგოლი 38 ელემენტით
 * ცალკე ტანჯვაა.
 *
 * ნულოვანი ვარიანტი გამორთულია და არა დამალული: სიის სიგრძე მუდმივი რჩება
 * და ვიზიტორი ხედავს, რომ ვარიანტი არსებობს, უბრალოდ ამ ფილტრთან არა.
 */
export type FilterOption = {
  value: string;
  label: string;
  count: number;
};

const COLLAPSED_COUNT = 6;

export default function FilterList({
  title,
  options,
  selected,
  onSelect,
  allLabel,
  moreLabel,
  lessLabel,
}: {
  title: string;
  options: FilterOption[];
  selected: string;
  onSelect: (value: string) => void;
  allLabel: string;
  moreLabel: string;
  lessLabel: string;
}) {
  const [expanded, setExpanded] = useState(false);

  if (options.length === 0) return null;

  const needsToggle = options.length > COLLAPSED_COUNT;
  const visible = expanded || !needsToggle ? options : options.slice(0, COLLAPSED_COUNT);
  const total = options.reduce((sum, o) => sum + o.count, 0);

  const rowClass = (isActive: boolean, disabled: boolean) =>
    `flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors ${
      isActive
        ? "bg-accent-soft font-medium text-accent"
        : disabled
          ? "cursor-not-allowed text-muted/60"
          : "text-body hover:bg-surface-alt hover:text-ink"
    }`;

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-ink">{title}</span>

      <ul className="-mx-2 space-y-0.5">
        <li>
          <button type="button" onClick={() => onSelect("")} className={rowClass(!selected, false)}>
            <span className="truncate">{allLabel}</span>
            <span className="shrink-0 text-xs text-muted">{total}</span>
          </button>
        </li>

        {visible.map((o) => {
          const isActive = selected === o.value;
          const disabled = o.count === 0 && !isActive;
          return (
            <li key={o.value}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(isActive ? "" : o.value)}
                aria-pressed={isActive}
                className={rowClass(isActive, disabled)}
              >
                <span className="truncate">{o.label}</span>
                <span className="shrink-0 text-xs text-muted">{o.count}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {needsToggle && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-xs font-medium text-accent transition-colors hover:underline"
        >
          {expanded ? lessLabel : `${moreLabel} (${options.length - COLLAPSED_COUNT})`}
        </button>
      )}
    </div>
  );
}
