"use client";

import { useEffect, useRef, useState } from "react";

/**
 * მაჩვენებელი დროში: მიმდინარე პერიოდი სვეტებად, შედარების პერიოდი —
 * ნაცრისფერი ხაზით. ერთი კომპონენტი გაყიდვებისთვისაც (₾) და
 * მოთხოვნებისთვისაც (რაოდენობა).
 *
 * ⚠ ფორმა „ემფაზისაა": ერთი სერია ბრენდის ფერშია, მეორე კონტექსტია და
 * რეცესიული. ორივე **ერთ ღერძზეა** (₾) — ორღერძიანი გრაფიკი არ გვაქვს.
 *
 * ⚠ ბიბლიოთეკის გარეშე, SVG-ით: ერთი გრაფიკისთვის 100 KB-იანი
 * დამოკიდებულება პანელის ჩატვირთვას შეანელებდა.
 *
 * ⚠ ნარინჯისფერის კონტრასტი თეთრზე 2.9:1-ია (3:1-ზე ნაკლები), ამიტომ
 * მნიშვნელობა მხოლოდ ფერზე არ რჩება: tooltip, ცხრილის ხედი და ღერძის
 * ციფრები ყველგან ტექსტად ამბობს იმავეს.
 */

export type TrendPoint = {
  key: string;
  label: string;
  value: number;
  /** შედარების პერიოდის იმავე რიგითი ჭრილი; `null` — წყვილი არ აქვს */
  previous: number | null;
  /** tooltip-ის დამატებითი ხაზი, მაგ. „3 გაყიდვა" */
  detail?: string;
};

const PAD = { top: 12, right: 12, bottom: 30, left: 60 };
const MAX_BAR = 24;

/**
 * სუფთა დანაყოფები: 0 / 500 / 1,000 …
 *
 * ⚠ `integer` — რაოდენობისთვის: ნახევარი მოთხოვნა არ არსებობს, ამიტომ
 * ბიჯი 1-ზე ნაკლები არ შეიძლება იყოს (სხვაგვარად 0 / 0.5 / 1 ჩანდა).
 */
function niceScale(max: number, integer: boolean): { top: number; step: number } {
  if (max <= 0) return integer ? { top: 4, step: 1 } : { top: 1000, step: 250 };
  const rough = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const residual = rough / magnitude;
  let step = (residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10) * magnitude;
  if (integer) step = Math.max(1, Math.round(step));
  return { top: Math.ceil(max / step) * step, step };
}

/** სვეტი, ზემოთ მომრგვალებული (4px), ფუძესთან სწორი */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export default function TrendChart({
  points: series,
  format,
  currentLabel,
  previousLabel,
  valueHeader,
  ariaLabel,
  integer = false,
  height = 260,
}: {
  points: TrendPoint[];
  format: (value: number) => string;
  currentLabel: string;
  previousLabel: string;
  /** ცხრილის ხედის სვეტის სათაური */
  valueHeader: string;
  ariaLabel: string;
  integer?: boolean;
  height?: number;
}) {
  const HEIGHT = height;
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const n = series.length;
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const band = n > 0 ? plotW / n : 0;
  const barW = Math.max(2, Math.min(MAX_BAR, band * 0.6));

  const max = Math.max(0, ...series.map((p) => Math.max(p.value, p.previous ?? 0)));
  const { top, step } = niceScale(max, integer);
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;
  const cx = (i: number) => PAD.left + i * band + band / 2;

  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);

  /* წარწერები ერთმანეთს რომ არ დაეჯახოს — ყოველი k-ური */
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / 64))));

  const previous = series
    .map((p, i) => (p.previous === null ? null : `${cx(i)},${y(p.previous)}`))
    .filter((p): p is string => p !== null);

  const point = active !== null ? series[active] : null;

  /*
    ⚠ tooltip სვეტის **გვერდით** დგება და არა თავზე — თავზე ის სწორედ
    იმ სვეტს ფარავდა, რომელზეც ადამიანი იყურება. მარჯვნივ, თუ ადგილია;
    თორემ მარცხნივ.
  */
  const TOOLTIP_W = 180;
  const tooltipLeft = (() => {
    if (active === null) return 0;
    const right = cx(active) + barW / 2 + 10;
    if (right + TOOLTIP_W <= width) return right;
    return Math.max(0, cx(active) - barW / 2 - 10 - TOOLTIP_W);
  })();

  return (
    <div>
      {/* ლეგენდა: ორი სერია — ყოველთვის, და მარკის ფორმით (სვეტი / ხაზი) */}
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-2.5 rounded-t-sm bg-accent" />
          {currentLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-muted" />
          {previousLabel}
        </span>
      </div>

      <div ref={boxRef} className="relative" onPointerLeave={() => setActive(null)}>
        {width > 0 && (
          <svg width={width} height={HEIGHT} role="img" aria-label={ariaLabel}>
            {/* ბადე — წვრილი, მთლიანი ხაზი */}
            {ticks.map((v) => (
              <g key={v}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(v)}
                  y2={y(v)}
                  className="stroke-border"
                  strokeWidth={1}
                />
                <text
                  x={PAD.left - 8}
                  y={y(v)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-muted font-latin text-2xs tabular-nums"
                >
                  {v.toLocaleString("ka-GE")}
                </text>
              </g>
            ))}

            {/* აქტიური ჭრილის ფონი */}
            {active !== null && (
              <rect
                x={PAD.left + active * band}
                y={PAD.top}
                width={band}
                height={plotH}
                className="fill-surface-alt"
              />
            )}

            {series.map((p, i) => {
              const h = Math.max(0, y(0) - y(p.value));
              return (
                <g key={p.key}>
                  {h > 0 && (
                    <path
                      d={barPath(cx(i) - barW / 2, y(p.value), barW, h)}
                      className={active === i ? "fill-accent-hover" : "fill-accent"}
                    />
                  )}
                  {i % labelEvery === 0 && (
                    <text
                      x={cx(i)}
                      y={HEIGHT - 10}
                      textAnchor="middle"
                      className="fill-muted text-2xs"
                    >
                      {p.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* წინა პერიოდი — 2px ხაზი; ერთ წერტილზე წერტილი, რომ გამოჩნდეს */}
            {previous.length > 1 && (
              <polyline
                points={previous.join(" ")}
                fill="none"
                className="stroke-muted"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {previous.length === 1 && (
              <circle
                cx={Number(previous[0].split(",")[0])}
                cy={Number(previous[0].split(",")[1])}
                r={4}
                className="fill-muted stroke-surface"
                strokeWidth={2}
              />
            )}
            {point && point.previous !== null && active !== null && (
              <circle
                cx={cx(active)}
                cy={y(point.previous)}
                r={4}
                className="fill-muted stroke-surface"
                strokeWidth={2}
              />
            )}

            {/* ფუძე */}
            <line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(0)}
              y2={y(0)}
              className="stroke-border-strong"
              strokeWidth={1}
            />

            {/* hover/focus არე — მთელი ჭრილი, არა მხოლოდ სვეტი */}
            {series.map((p, i) => (
              <rect
                key={`hit-${p.key}`}
                x={PAD.left + i * band}
                y={PAD.top}
                width={band}
                height={plotH}
                fill="transparent"
                tabIndex={0}
                aria-label={`${p.label}: ${format(p.value)}`}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="cursor-default outline-none"
              />
            ))}
          </svg>
        )}

        {point && (
          <div
            className="pointer-events-none absolute top-2 z-10 w-[180px] rounded-md border border-border bg-surface px-3 py-2 shadow-card-hover"
            style={{ left: tooltipLeft }}
          >
            <p className="text-2xs text-muted">{point.label}</p>
            <p className="mt-0.5 text-base font-semibold text-ink">{format(point.value)}</p>
            {point.detail && <p className="text-2xs text-muted">{point.detail}</p>}
            {point.previous !== null && (
              <p className="mt-1.5 flex items-center gap-1.5 border-t border-border pt-1.5 text-xs text-body">
                <span className="h-0.5 w-3 rounded-full bg-muted" />
                {previousLabel}: <span className="font-medium text-ink">{format(point.previous)}</span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* ცხრილი — ყველა ციფრი hover-ის გარეშეც ხელმისაწვდომია */}
      <details className="mt-3 border-t border-border pt-3">
        <summary className="cursor-pointer text-xs text-muted hover:text-ink">ცხრილად ნახვა</summary>
        <div className="mt-2 max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-2xs text-muted">
              <tr>
                <th className="py-1.5 font-medium">პერიოდი</th>
                <th className="py-1.5 text-right font-medium">{valueHeader}</th>
                <th className="py-1.5 text-right font-medium">{previousLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {series.map((p) => (
                <tr key={p.key}>
                  <td className="py-1.5 text-body">{p.label}</td>
                  <td className="py-1.5 text-right text-ink">
                    {format(p.value)}
                    {p.detail && <span className="ml-1.5 text-2xs text-muted">{p.detail}</span>}
                  </td>
                  <td className="py-1.5 text-right text-muted">
                    {p.previous === null ? "—" : format(p.previous)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
