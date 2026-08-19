import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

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
