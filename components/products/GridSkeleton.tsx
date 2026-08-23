/**
 * ბადის ჩონჩხი — კატალოგისა და კატეგორიის `loading.tsx`-ისთვის.
 *
 * ⚠ რატომ იმეორებს ნამდვილ განლაგებას ასე ზუსტად: ჩონჩხის აზრი ისაა, რომ
 * შიგთავსი მის ადგილას ჩადგეს და გვერდი არ ხტებოდეს. თუ ბარათის ზომა ან
 * ბადის სვეტები არ დაემთხვა, ჩონჩხი თვითონ გახდება CLS-ის წყარო — ანუ
 * გამოსწორების ნაცვლად გააფუჭებს იმას, რაც ახლა ნულია.
 *
 * ამიტომ კლასები `ProductGrid`-სა და `ProductCard`-ს ზუსტად უნდა ემთხვეოდეს:
 *   ბადე    → grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4
 *   ბარათი  → aspect-square ფოტო + სამი ხაზი + ფასი
 *   ფილტრი  → hidden w-64 shrink-0 lg:block
 */

/** ერთი ნაცრისფერი ზოლი. */
function Bar({ className }: { className: string }) {
  return <span className={`block rounded-sm bg-surface-alt ${className}`} />;
}

function CardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-md border border-border bg-surface shadow-card">
      <div className="aspect-square bg-surface-alt" />
      <div className="flex flex-1 flex-col p-3">
        <Bar className="h-2.5 w-12" />
        <Bar className="mt-2 h-3.5 w-full" />
        <Bar className="mt-1.5 h-3.5 w-3/4" />
        <Bar className="mt-2 h-3 w-16" />
        <Bar className="mt-auto h-5 w-20" />
      </div>
    </div>
  );
}

/**
 * @param count რამდენი ბარათი დაიხატოს. ნაგულისხმევი 8 პირველ ეკრანს ავსებს
 *              მობილურზეც და დესკტოპზეც, ზედმეტი DOM-ის გარეშე.
 */
export default function GridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="animate-pulse lg:flex lg:gap-8" aria-hidden>
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="rounded-lg border border-border bg-surface p-5">
          <Bar className="mb-4 h-4 w-20" />
          <Bar className="h-3 w-full" />
          <Bar className="mt-2.5 h-3 w-5/6" />
          <Bar className="mt-2.5 h-3 w-4/6" />
          <Bar className="mt-6 h-4 w-16" />
          <Bar className="mt-3 h-3 w-full" />
          <Bar className="mt-2.5 h-3 w-3/5" />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="mb-4 flex items-center gap-3">
          <Bar className="h-10 w-28 lg:hidden" />
          <Bar className="h-10 w-40 lg:ml-auto" />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: count }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
