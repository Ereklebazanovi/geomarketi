import Link from "next/link";
import { ArrowRight, PackageOpen } from "lucide-react";
import { strings } from "@/lib/ui-strings";
import type { Locale } from "@/types";

/**
 * ხედი მაშინ, როცა კატალოგში ჯერ არც ერთი პროდუქტი არ დევს.
 *
 * ⚠ ეს განზრახ არ არის იგივე, რაც „ვერაფერი მოიძებნა“. ფილტრის ცარიელი
 * შედეგი ვიზიტორის მოქმედების პასუხია და მას ფილტრის შეცვლა ეთქმის;
 * ცარიელი კატალოგი კი მაღაზიის მდგომარეობაა, სადაც ვიზიტორს შესაცვლელი
 * არაფერი აქვს და იმავე ტექსტი საიტს გაფუჭებულად აჩვენებს.
 *
 * ღილაკი კონტაქტის გვერდზე მიდის და არა პირდაპირ ტელეფონზე: საკონტაქტო
 * მონაცემები მხოლოდ `settings/general`-ში ცხოვრობს.
 *
 * `scope` სათაურს ირჩევს: ცარიელი კატეგორია მაშინაც დარჩება, როცა
 * კატალოგი უკვე შევსებულია, და იქ „კატალოგი ივსება“ ტყუილი იქნებოდა.
 */
export default function CatalogEmpty({
  locale,
  scope = "catalog",
}: {
  locale: Locale;
  scope?: "catalog" | "category";
}) {
  const s = strings(locale);

  return (
    <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center">
      <PackageOpen className="mx-auto h-7 w-7 text-muted" />
      <p className="mt-3 text-base text-ink">
        {scope === "category" ? s.catalog.emptyCategory : s.catalog.emptyCatalog}
      </p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">{s.catalog.emptyCatalogHint}</p>
      <Link
        href={`/${locale}/contact`}
        className="mt-5 inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover"
      >
        {s.catalog.emptyCatalogCta}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
