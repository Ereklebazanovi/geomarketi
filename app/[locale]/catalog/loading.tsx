import GridSkeleton from "@/components/products/GridSkeleton";

/**
 * კატალოგის ჩატვირთვის მდგომარეობა.
 *
 * ⚠ ტექსტი აქ განზრახ არ წერია, თუმცა `lib/ui-strings.ts`-ში „იტვირთება..."
 * გვაქვს: სათაური სამ ენაზე იქნებოდა საჭირო, ჩონჩხი კი ენისგან
 * დამოუკიდებელია და უფრო მეტს ეუბნება ვიზიტორს — ის ხედავს, სად რა
 * ჩადგება. §12-ის წესს ეს არ არღვევს, რადგან ხილული ტექსტი საერთოდ არ არის.
 *
 * ⚠ 2026-08-22-ს ნავიგაციის ბმულებს `prefetch` გამოვურთეთ (იხ. Navbar-ის
 * `NO_PREFETCH`), ანუ კატეგორიაზე გადასვლა ახლა რეალურ მოთხოვნას ითხოვს.
 * სწორედ ამიტომ გახდა ეს ფაილი საჭირო: აქამდე გადასვლა ან მყისიერი იყო,
 * ან ცარიელ ეკრანს აჩვენებდა.
 */
export default function CatalogLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8" data-skeleton="catalog">
      {/* სათაურის ადგილი — h1-ის იმავე სიმაღლით, რომ ბადე არ ჩამოიწიოს */}
      <div className="mb-6 h-8 w-40 animate-pulse rounded-sm bg-surface-alt lg:h-9" aria-hidden />
      <GridSkeleton />
    </div>
  );
}
