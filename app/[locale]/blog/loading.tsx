/**
 * ბლოგის სიის ჩატვირთვის მდგომარეობა.
 *
 * განლაგება `page.tsx`-ს იმეორებს: `max-w-5xl`, სათაური ქვესათაურით და
 * ბარათების ბადე `aspect-16/9` ფოტოთი.
 *
 * ⚠ ტექსტის ბლოკის სიმაღლე გამოცნობილი არ არის — გაზომილია. პირველი
 * ვერსია ~100px-ს იკავებდა, ნამდვილი ბარათი კი 162-ს, და გადასვლისას
 * CLS 0.129 გამოვიდა (ზღვარი 0.1). ანუ ჩონჩხი, რომელიც ხტუნვის
 * წინააღმდეგ გვჭირდებოდა, თვითონ იყო ხტუნვის წყარო.
 *
 * ⚠ ბარათი მხოლოდ ერთია. წესი, რომელიც გაზომვამ გამოიღო:
 * **ჩონჩხი შიგთავსზე ნაკლები უნდა იყოს, არა მეტი.** თუ ჩონჩხი მოკლეა,
 * ნამდვილი შიგთავსი ქვემოთ ემატება და ხილულს არაფერს წევს — ხტუნვა ნული.
 * თუ გრძელია, გვერდი იკუმშება და ფუთერი ზემოთ ხტება: ექვსმა ბარათმა
 * CLS 0.129 მოგვცა, სამმა 0.118, ერთმა კი ნული.
 *
 * ბლოგს ახლა ერთი გამოქვეყნებული პოსტი აქვს. ეს რიცხვი მაშინაც უსაფრთხოა,
 * როცა პოსტები მოიმატებს — ზრდის მიმართულება უვნებელია.
 */
export default function BlogLoading() {
  return (
    <div className="mx-auto max-w-5xl animate-pulse px-4 py-8" aria-hidden data-skeleton="blog">
      <header className="mb-8">
        <span className="block h-8 w-32 rounded-sm bg-surface-alt lg:h-9" />
        <span className="mt-2 block h-4 w-72 max-w-full rounded-sm bg-surface-alt" />
      </header>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 1 }, (_, i) => (
          <div
            key={i}
            className="flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card"
          >
            <div className="aspect-16/9 bg-surface-alt" />
            {/*
              h-40.5 = 162px — ზუსტად ნამდვილი ბარათის ტექსტის ბლოკი.
              ⚠ box-sizing: border-box, ანუ p-4 ამ 162-ის შიგნითაა და არა
              დამატებით. სწორედ ეს არ გამომრჩა პირველ ცდაზე.
            */}
            <div className="flex h-40.5 flex-col p-4">
              <span className="block h-3.5 w-24 rounded-sm bg-surface-alt" />
              <span className="mt-1.5 block h-6 w-full rounded-sm bg-surface-alt" />
              <span className="mt-2 block h-5 w-full rounded-sm bg-surface-alt" />
              <span className="mt-1 block h-5 w-5/6 rounded-sm bg-surface-alt" />
              <span className="mt-3.5 block h-5 w-20 rounded-sm bg-surface-alt" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
