import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://geomarti.ge";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // ადმინკა და API ინდექსაციას არ ექვემდებარება;
      // ძებნის შედეგები კი დუბლიკატ კონტენტს წარმოქმნიდა.
      disallow: ["/admin", "/api", "/*/search"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
