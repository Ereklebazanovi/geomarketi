import type { SpecBlock } from "@/lib/spec-sheet";

/**
 * მახასიათებლების ცხრილი.
 *
 * ერთი და იგივე ხედი ორ წყაროს ემსახურება: პანელის მახასიათებლების ველს
 * (`product.specs`) და აღწერაში ჩასმულ სიას, რომელსაც `lib/spec-sheet.ts`
 * შლის. ორივე ერთნაირად უნდა გამოიყურებოდეს, თორემ ერთსა და იმავე გვერდზე
 * ორი სხვადასხვა ცხრილი გამოჩნდებოდა.
 *
 * ⚠ სახელის სვეტი განზრახ ვიწროა (2/5): მნიშვნელობები ხშირად გრძელია
 * („12 MP, f/2.4, f/2.2, Ultrawide, Macro, 5 MP") და თანაბარი გაყოფისას
 * ისინი ორ-სამ ხაზად იშლებოდა, სახელის გვერდით კი ცარიელი ადგილი რჩებოდა.
 */
export default function SpecSheet({ blocks }: { blocks: SpecBlock[] }) {
  if (blocks.length === 0) return null;

  return (
    <dl className="divide-y divide-border overflow-hidden rounded-lg border border-border">
      {blocks.map((block, index) => {
        if (block.kind === "group") {
          return (
            <div key={index} className="bg-surface-alt px-4 py-2.5">
              <span className="text-sm font-semibold text-ink">{block.title}</span>
            </div>
          );
        }

        if (block.kind === "item") {
          return (
            <div key={index} className="flex gap-2 px-4 py-2.5 text-sm text-body">
              <span aria-hidden className="text-muted">
                •
              </span>
              <span>{block.text}</span>
            </div>
          );
        }

        return (
          <div key={index} className="flex gap-4 px-4 py-2.5">
            <dt className="w-2/5 shrink-0 text-sm text-muted">{block.label}</dt>
            <dd className="w-3/5 text-sm text-ink">{block.value}</dd>
          </div>
        );
      })}
    </dl>
  );
}
