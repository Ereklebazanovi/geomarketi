import type { MetadataRoute } from "next";

/**
 * Web app manifest — ეს ხდის საიტს ტელეფონის ეკრანზე დასაინსტალირებელს.
 *
 * შეთავაზების §2: „ტელეფონის ეკრანზე აპლიკაციად დაინსტალირება, App Store-ისა
 * და Play Store-ის გარეშე". ანუ საჭიროა ინსტალირებადობა და არა push-შეტყობინებები
 * (ისინი მოცულობაში არ არის და VAPID გასაღებებს მოითხოვდა).
 *
 * ⚠ `start_url: "/"` განზრახ ლოკალის გარეშეა: `proxy.ts` ისედაც ამისამართებს
 * ენაზე cookie-ს ან ბრაუზერის მიხედვით. ფიქსირებული `/ka` რუს მომხმარებელს
 * ყოველ გახსნაზე ქართულ ვერსიაზე გადაისვრიდა.
 *
 * ⚠ `id` ცხადადაა მითითებული. მისი გარეშე ბრაუზერი `start_url`-ს იყენებს
 * იდენტიფიკატორად და მისამართის ნებისმიერი შეცვლა ინსტალაციას ახალ
 * აპლიკაციად აღიქმევდა.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Geo Marti",
    short_name: "Geo Marti",
    description: "საყოფაცხოვრებო და ციფრული ტექნიკა. მიწოდება საქართველოს მასშტაბით.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#fa660f",
    lang: "ka",
    dir: "ltr",
    categories: ["shopping"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // maskable: Android-ზე ხატულა სისტემის ფორმაში ჩაიჭრება. 512-ის
      // ფარგლებში ნიშანს ~14% მინდორი აქვს გარშემო სწორედ ამიტომ.
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
