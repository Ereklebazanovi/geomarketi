"use client";

import Link from "next/link";
import { ArrowRight, PackageSearch } from "lucide-react";
import { useLocale } from "@/lib/locale-context";
import { strings } from "@/lib/ui-strings";

/**
 * 404, ლოკალის ხის შიგნით — ანუ ნავიგაციითა და ფუთერით.
 *
 * ⚠ აქამდე ეს ფაილი არ არსებობდა და ვიზიტორი Next-ის ნაგულისხმევ ეკრანს
 * ხედავდა: ინგლისურად "This page could not be found", ნავიგაციის გარეშე.
 * ქართული მაღაზიისთვის, რომელსაც რეკლამა ელოდება, ეს ჩიხია — ყოველი
 * ძველი ბმული, ამოწურული პროდუქტი და შეცდომით აკრეფილი მისამართი აქ მოდის.
 *
 * ⚠ ლოკალი კონტექსტიდან მოდის და არა `headers()`-იდან. პირველად `headers()`
 * ვცადე და 404 საერთოდ გატყდა: ეს გვერდი პრერენდერდება, request-ის API კი
 * იქ მიუწვდომელია და შედეგად "Internal Server Error" ჩნდებოდა — ანუ
 * გამოსწორება თავად უარესი იყო, ვიდრე პრობლემა. `params`-იც არ გამოდგება:
 * `not-found.tsx`-ს პარამეტრები არ გადაეცემა.
 */
export default function LocaleNotFound() {
  const { locale } = useLocale();
  const s = strings(locale);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-accent-soft">
        <PackageSearch className="h-7 w-7 text-accent" />
      </span>

      <p className="mt-6 text-sm font-medium tracking-widest text-muted">404</p>
      <h1 className="font-display mt-1 text-2xl text-ink lg:text-3xl">{s.notFound.title}</h1>
      <p className="mt-3 text-base text-body">{s.notFound.text}</p>

      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link
          href={`/${locale}/catalog`}
          className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
        >
          {s.notFound.toCatalog}
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href={`/${locale}`}
          className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-5 py-3 text-sm font-medium text-body transition-colors hover:border-accent hover:text-accent"
        >
          {s.notFound.toHome}
        </Link>
      </div>
    </div>
  );
}
