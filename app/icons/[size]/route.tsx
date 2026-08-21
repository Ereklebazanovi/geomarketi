import { ImageResponse } from "next/og";

/**
 * PWA-ს ხატულები, კოდით გენერირებული.
 *
 * ⚠ რატომ არა `public/`-ში ჩადებული PNG: ლოგოს ვექტორული ფაილი ჯერ არ
 * მოგვცემია (შეთავაზების §9.2 ითხოვს). ბინარული ხატულა რომ ჩამედო,
 * ლოგოს მიღებისას ის მაინც გადასაკეთებელი იქნებოდა და, რაც უარესია,
 * ვინმეს ეგონებოდა, რომ საბოლოო ვერსიაა.
 *
 * აქ სიტყვიერი ნიშანია აქცენტის ფონზე. ლოგოს მიღების შემდეგ ერთი ფაილის
 * შეცვლაა საკმარისი და ორივე ზომა ავტომატურად განახლდება.
 *
 * ზომები ცხადადაა შემოსაზღვრული: თვითნებურ რიცხვზე გენერაცია ღია კარია
 * არასაჭირო დატვირთვისთვის.
 */

const SIZES = [192, 512] as const;
const ACCENT = "#1d4ed8";

export function generateStaticParams() {
  return SIZES.map((size) => ({ size: String(size) }));
}

export async function GET(_req: Request, ctx: RouteContext<"/icons/[size]">) {
  const { size: raw } = await ctx.params;
  const size = Number(raw);

  if (!SIZES.includes(size as (typeof SIZES)[number])) {
    return new Response("Not found", { status: 404 });
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: ACCENT,
          color: "#ffffff",
          fontSize: size * 0.42,
          fontWeight: 700,
          letterSpacing: "-0.03em",
        }}
      >
        GM
      </div>
    ),
    { width: size, height: size },
  );
}
