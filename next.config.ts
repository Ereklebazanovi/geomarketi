import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /*
    ⚠ `serverExternalPackages: ["firebase-admin"]` აქ იყო და მოხსნილია.

    გარეთ დატოვებული პაკეტი runtime-ზე `require()`-ით იტვირთება. Vercel-ზე
    ეს ჯაჭვი წყდებოდა: firebase-admin/auth → jwks-rsa → jose@6, რომელიც
    სუფთა ESM-ია, და ფუნქცია ჩატვირთვისავე ვარდებოდა ERR_REQUIRE_ESM-ით.
    შედეგად ყველა API route 500-ს აბრუნებდა, `/api/app` და `/firestore` კი
    იტვირთებოდა — ანუ მარტო `auth` იყო გატეხილი.

    ლოკალურად არ ჩანდა, რადგან Node-ის require(ESM) იქ მუშაობს.
    jose-ის ვერსიის დაწევა გამოსავალი არ არის: jwks-rsa `^6.1.3`-ს ითხოვს.

    შეფუთვისას ESM/CJS build-ზე წყდება და runtime-ზე require აღარ ხდება.
  */

  images: {
    /*
      ტრანსფორმაცია URL-ში ჩაისმის (f_auto, q_auto, w_) და Cloudinary თავად
      არჩევს ფორმატს ბრაუზერის მიხედვით — Next-ის ოპტიმიზატორს გვერდს ვუვლით.

      loader გლობალურად ეწერება და არა `loader` prop-ით: prop ფუნქციაა და
      Server Component-იდან Client Component-ში ვერ სერიალიზდება.
    */
    loader: "custom",
    loaderFile: "./lib/cloudinary-loader.ts",

    // images.domains Next 16-ში deprecated-ია — remotePatterns გვაქვს.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
    ],
    // Next 16-ის default [75]-ია; ბარათებზე უფრო მსუბუქი ხარისხიც გვჭირდება
    qualities: [60, 75, 90],
  },

  async redirects() {
    return [
      // /admin → პირველი სამუშაო ეკრანი.
      // კონფიგში და არა `redirect()`-ით page-ში: სერვერი მაშინვე 307-ს აბრუნებს,
      // page-ის ვარიანტში კი ცარიელი ადმინის ჩარჩო ჯერ დაიხატებოდა და
      // გადამისამართება მხოლოდ ჰიდრატაციის შემდეგ მოხდებოდა.
      { source: "/admin", destination: "/admin/categories", permanent: false },
    ];
  },
};

export default nextConfig;
