"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { displayCase } from "@/lib/i18n";
import type { Locale } from "@/types";

const INTERVAL_MS = 6000;

/**
 * მთავარი გვერდის სლაიდერი.
 *
 * ხელით გადართვა ავტომატურ ტაიმერს თავიდან უშვებს — თორემ მომხმარებელი
 * ისარს დააჭერს და სლაიდი მაშინვე გადაირბენს.
 *
 * პირველი სლაიდი `priority`-თაა და ის არის LCP; დანარჩენები ჩვეულებრივ
 * იტვირთება. `prefers-reduced-motion`-ზე ავტომატური გადართვა ითიშება.
 */
export default function HeroSlider({
  slides,
  title,
  subtitle,
  ctaLabel,
  ctaHref,
  locale,
}: {
  slides: string[];
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  locale: Locale;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const count = slides.length;

  const go = useCallback(
    (next: number) => setIndex(((next % count) + count) % count),
    [count],
  );

  useEffect(() => {
    if (count < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    timer.current = setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [index, count, paused]);

  return (
    <section
      className="relative isolate overflow-hidden bg-ink"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* სლაიდები */}
      {slides.map((src, i) => (
        <div
          key={src}
          className={`absolute inset-0 transition-opacity duration-700 ${
            i === index ? "opacity-100" : "opacity-0"
          }`}
          aria-hidden={i !== index}
        >
          <Image
            src={src}
            alt=""
            fill
            sizes="100vw"
            className="object-cover"
            priority={i === 0}
          />
        </div>
      ))}

      {/*
        გრადიენტი ტექსტის მხარეს მუქდება — თეთრი ტექსტი ნებისმიერ ფოტოზე
        იკითხება და კონტრასტი WCAG-ის ზღვარს არ ცდება.
      */}
      <div className="absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/70 to-ink/30" />

      <div className="relative mx-auto flex min-h-[420px] max-w-7xl flex-col justify-center px-4 py-14 lg:min-h-[520px]">
        <div className="max-w-xl">
          <h1 className="font-display text-3xl leading-tight text-white lg:text-4xl">{displayCase(title)}</h1>
          {subtitle && <p className="mt-4 text-base text-white/85">{subtitle}</p>}

          <Link
            href={`/${locale}${ctaHref}`}
            className="mt-7 inline-flex items-center gap-2 rounded-md bg-accent px-7 py-3.5 text-base font-medium text-accent-ink transition-colors hover:bg-accent-hover"
          >
            {ctaLabel}
            <ArrowRight className="h-5 w-5" />
          </Link>
        </div>

        {count > 1 && (
          <div className="mt-10 flex items-center gap-3">
            <button
              onClick={() => go(index - 1)}
              className="rounded-md border border-white/30 p-2 text-white transition-colors hover:border-white hover:bg-white/10"
              aria-label="წინა"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => go(index + 1)}
              className="rounded-md border border-white/30 p-2 text-white transition-colors hover:border-white hover:bg-white/10"
              aria-label="შემდეგი"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="ml-2 flex gap-2">
              {slides.map((src, i) => (
                <button
                  key={src}
                  onClick={() => go(i)}
                  className={`h-1.5 rounded-full transition-all ${
                    i === index ? "w-8 bg-accent" : "w-4 bg-white/40 hover:bg-white/70"
                  }`}
                  aria-label={`სლაიდი ${i + 1}`}
                  aria-current={i === index}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
