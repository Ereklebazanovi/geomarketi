import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /*
    firebase-admin native მოდულებს იყენებს — bundler-მა არ უნდა შეფუთოს.

    ⚠ ეს ხაზი ფაქტობრივად დეკორატიულია: firebase-admin Next-ის ჩაშენებულ
    სიაშია (`next/dist/lib/server-external-packages.jsonc`), ანუ ისედაც
    external-ია და სიიდან გამორთვა შეუძლებელია. აქ იმისთვის რჩება, რომ
    მოხსნა გამოსავლად არავინ ჩათვალოს — ერთხელ უკვე ვცადე და არაფერი შეიცვალა.

    შედეგი, რაც უნდა გვახსოვდეს: external პაკეტი runtime-ზე `require()`-ით
    იტვირთება, ხოლო `firebase-admin/auth` → jwks-rsa → jose@6 სუფთა ESM-ია.
    Vercel-ზე ეს ERR_REQUIRE_ESM-ს იძლევა. იხ. lib/admin-auth.ts.
  */
  serverExternalPackages: ["firebase-admin"],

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

  async headers() {
    return [
      {
        /*
          ⚠ service worker არასოდეს უნდა დაიქეშოს. თუ ბრაუზერს ძველი sw.js
          დარჩა, ის ძველი წესებით განაგრძობს მუშაობას და გამოსწორება
          მომხმარებლამდე ვერ მივა.
        */
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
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
