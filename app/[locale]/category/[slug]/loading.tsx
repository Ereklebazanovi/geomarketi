import GridSkeleton from "@/components/products/GridSkeleton";

/**
 * კატეგორიის ჩატვირთვის მდგომარეობა.
 *
 * განლაგება `page.tsx`-ს იმეორებს: ნამსხვრევები, სათაური, რაოდენობა, ბადე.
 */
export default function CategoryLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8" data-skeleton="category">
      <div className="animate-pulse" aria-hidden>
        {/* ნამსხვრევები */}
        <div className="mb-4 flex items-center gap-2">
          <span className="block h-3 w-12 rounded-sm bg-surface-alt" />
          <span className="block h-3 w-16 rounded-sm bg-surface-alt" />
          <span className="block h-3 w-24 rounded-sm bg-surface-alt" />
        </div>

        <div className="mb-6">
          <span className="block h-8 w-56 rounded-sm bg-surface-alt lg:h-9" />
          <span className="mt-2 block h-3.5 w-28 rounded-sm bg-surface-alt" />
        </div>
      </div>

      <GridSkeleton />
    </div>
  );
}
