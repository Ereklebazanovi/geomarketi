/**
 * პროდუქტის ჩატვირთვის მდგომარეობა.
 *
 * განლაგება `ProductDetailClient`-ს იმეორებს: `grid gap-8 lg:grid-cols-2`,
 * მარცხნივ კვადრატული გალერეა, მარჯვნივ დასახელება, ფასი და ღილაკები.
 */
export default function ProductLoading() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse px-4 py-8" aria-hidden data-skeleton="product">
      {/* ნამსხვრევები */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="block h-3 w-12 rounded-sm bg-surface-alt" />
        <span className="block h-3 w-16 rounded-sm bg-surface-alt" />
        <span className="block h-3 w-24 rounded-sm bg-surface-alt" />
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* გალერეა */}
        <div>
          <div className="aspect-square rounded-lg bg-surface-alt" />
          <div className="mt-3 flex gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <span key={i} className="block h-16 w-16 rounded-md bg-surface-alt" />
            ))}
          </div>
        </div>

        {/* დეტალები */}
        <div>
          <span className="block h-3 w-20 rounded-sm bg-surface-alt" />
          <span className="mt-3 block h-7 w-full rounded-sm bg-surface-alt" />
          <span className="mt-2 block h-7 w-2/3 rounded-sm bg-surface-alt" />

          <span className="mt-6 block h-9 w-40 rounded-sm bg-surface-alt" />
          <span className="mt-3 block h-4 w-24 rounded-sm bg-surface-alt" />

          <span className="mt-7 block h-12 w-full rounded-md bg-surface-alt" />
          <div className="mt-3 flex gap-2">
            <span className="block h-11 flex-1 rounded-md bg-surface-alt" />
            <span className="block h-11 flex-1 rounded-md bg-surface-alt" />
          </div>

          {/* მახასიათებლები */}
          <div className="mt-8 space-y-3">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex justify-between gap-4">
                <span className="block h-3.5 w-32 rounded-sm bg-surface-alt" />
                <span className="block h-3.5 w-24 rounded-sm bg-surface-alt" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
