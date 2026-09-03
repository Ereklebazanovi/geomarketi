"use client";

/**
 * უკანასკნელი საზღვარი: აქ მაშინ ხვდება, როცა root layout-იც კი გატყდა.
 *
 * ⚠ ამ დონეზე ჩვენი layout არ არსებობს, ამიტომ `<html>` და `<body>` თავად
 * უნდა დავხატოთ. ლოკალიც მიუწვდომელია, ამიტომ ტექსტი ქართულია, საიტის
 * ნაგულისხმევი ენა.
 *
 * ეს გვერდი იშვიათად უნდა ჩანდეს. თუ ჩანს, ჟურნალში `digest`-ით მოძებნე.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // ვიზიტორს digest-ს არ ვაჩვენებთ, მაგრამ კონსოლში უნდა დარჩეს — ჟურნალთან ერთადერთი კავშირია
  console.error("[global error]", error.digest ?? "", error.message);

  return (
    <html lang="ka">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f6f7f9",
          color: "#1f2430",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
          textAlign: "center",
          padding: 24,
        }}
      >
        <div style={{ maxWidth: 360 }}>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>დაფიქსირდა შეცდომა</h1>
          <p style={{ fontSize: 14, lineHeight: 1.5, color: "#4a5160", margin: "0 0 20px" }}>
            გვერდი ვერ ჩაიტვირთა. სცადეთ ხელახლა.
          </p>
          <button
            onClick={reset}
            style={{
              background: "#fa660f",
              color: "#0c1e30",
              border: 0,
              borderRadius: 6,
              padding: "12px 24px",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            ხელახლა ცდა
          </button>
        </div>
      </body>
    </html>
  );
}
