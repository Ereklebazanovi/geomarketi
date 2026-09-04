import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * გაზიარების ბარათი (OpenGraph) იმ გვერდებისთვის, სადაც პროდუქტის ფოტო არაა.
 *
 * შეთავაზების §2, SEO: „გაზიარების ბარათები სოც. ქსელებისთვის". პროდუქტის
 * გვერდი საკუთარ ფოტოს იყენებს, დანარჩენებს კი აქამდე არაფერი ჰქონდათ და
 * Facebook-ზე ან WhatsApp-ზე გაზიარებისას მხოლოდ ტექსტი ჩანდა.
 *
 * ⚠ ფონტი `assets/`-იდან იკითხება და არა `node_modules/`-იდან. მიზეზი:
 * Vercel-ზე ფუნქციის პაკეტში მხოლოდ ის ფაილები ხვდება, რომლებსაც Next
 * აკვალიანებს; node_modules-ის აქტივზე დაყრდნობა runtime-ზე ჩავარდებოდა.
 *
 * BPG Nino Mtavruli მაიუსკულური ფონტია — იგივე, რითაც საიტის სათაურები
 * იწერება, ანუ ბარათი ბრენდს ემთხვევა.
 */

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

const ACCENT = "#fa660f"; // ლოგოს აქცენტი, იხ. app/globals.css

let fontCache: Buffer | null = null;
let logoCache: string | null = null;

async function georgianFont(): Promise<Buffer> {
  fontCache ??= await readFile(join(process.cwd(), "assets/bpg-nino-mtavruli.ttf"));
  return fontCache;
}

/**
 * ლოგოს ნიშანი data URI-ად.
 *
 * ⚠ იკითხება `assets/`-იდან და არა `public/`-იდან, ფონტის მსგავსად:
 * public-ის ფაილები CDN-ით ისერვისება და ფუნქციის პაკეტში მოხვედრა
 * გარანტირებული არ არის, `assets/`-ის წაკითხვა კი უკვე გამოცდილია.
 *
 * ცალკე, პატარა ასლია (220px) და არა `public/logo-icon.png`: ბარათში
 * ის 96px-ზე იხატება, სრული ზომის ჩადება კი base64-ს ტყუილად ბერავს.
 */
async function logoDataUri(): Promise<string> {
  if (logoCache === null) {
    const png = await readFile(join(process.cwd(), "assets/brand/logo-icon-og.png"));
    logoCache = `data:image/png;base64,${png.toString("base64")}`;
  }
  return logoCache;
}

/**
 * @param title    დიდი სათაური (გვერდის დასახელება)
 * @param subtitle დამატებითი ხაზი; ცარიელი დასაშვებია
 */
export async function renderOgCard(title: string, subtitle = ""): Promise<ImageResponse> {
  const [font, logo] = await Promise.all([georgianFont(), logoDataUri()]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#ffffff",
          padding: 72,
          fontFamily: "BPG Nino",
        }}
      >
        {/* ლოგო: ნიშანი და სიტყვიერი ნაწილი, საიტის ნავიგაციის მსგავსად */}
        <div style={{ display: "flex", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} width={96} height={75} alt="" />
          <div style={{ display: "flex", alignItems: "baseline", fontSize: 44, marginLeft: 20 }}>
            <span style={{ color: "#0c1e30" }}>Geo</span>
            <span style={{ color: ACCENT, marginLeft: 10 }}>Marti</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontSize: title.length > 40 ? 62 : 84,
              lineHeight: 1.15,
              color: "#1f2430",
            }}
          >
            {title}
          </div>

          {subtitle && (
            <div style={{ display: "flex", marginTop: 20, fontSize: 32, color: "#4a5160" }}>
              {subtitle}
            </div>
          )}
        </div>

        {/* ქვედა ზოლი: აქცენტის ხაზი და დომენი */}
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", width: 90, height: 8, background: ACCENT }} />
          <div style={{ display: "flex", marginLeft: 24, fontSize: 28, color: "#6b7280" }}>
            geomarti.ge
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [{ name: "BPG Nino", data: font, style: "normal", weight: 400 }],
    },
  );
}
