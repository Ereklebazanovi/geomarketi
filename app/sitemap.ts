import type { MetadataRoute } from "next";
import { getBlogPosts, getCategories, getProducts } from "@/lib/server-data";
import { SITE_URL } from "@/lib/site";
import { LOCALES } from "@/types";

/**
 * sitemap.xml
 *
 * თითოეული გვერდი სამივე ენაზე შედის და alternates.languages-ით
 * ერთმანეთზეა მიბმული, რომ Google-მა ვერსიები დუბლიკატად არ ჩათვალოს.
 */

export const revalidate = 3600;



/** ერთი ჩანაწერი სამივე ენის hreflang-ით */
function entry(
  path: string,
  options: { priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]; lastModified?: Date },
): MetadataRoute.Sitemap {
  return LOCALES.map((locale) => ({
    url: `${SITE_URL}/${locale}${path}`,
    lastModified: options.lastModified ?? new Date(),
    changeFrequency: options.changeFrequency,
    priority: options.priority,
    alternates: {
      languages: Object.fromEntries(LOCALES.map((l) => [l, `${SITE_URL}/${l}${path}`])),
    },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products, posts] = await Promise.all([
    getCategories(),
    getProducts(),
    getBlogPosts(),
  ]);

  return [
    ...entry("", { priority: 1, changeFrequency: "daily" }),
    ...entry("/catalog", { priority: 0.9, changeFrequency: "daily" }),
    ...entry("/about", { priority: 0.5, changeFrequency: "monthly" }),
    ...entry("/contact", { priority: 0.5, changeFrequency: "monthly" }),
    ...entry("/blog", { priority: 0.6, changeFrequency: "weekly" }),

    ...categories.flatMap((c) =>
      entry(`/category/${c.slug}`, { priority: 0.8, changeFrequency: "daily" }),
    ),

    ...products.flatMap((p) =>
      entry(`/products/${p.slug}`, {
        priority: 0.7,
        changeFrequency: "weekly",
        lastModified: p.updatedAt ? new Date(p.updatedAt) : undefined,
      }),
    ),

    // ბლოგი: მხოლოდ გამოქვეყნებული პოსტები — getBlogPosts ისედაც ფილტრავს
    ...posts.flatMap((post) =>
      entry(`/blog/${post.slug}`, {
        priority: 0.6,
        changeFrequency: "monthly",
        lastModified: post.publishedAt ? new Date(post.publishedAt) : undefined,
      }),
    ),

    ...["terms", "returns", "warranty", "delivery", "privacy"].flatMap((doc) =>
      entry(`/${doc}`, { priority: 0.3, changeFrequency: "yearly" }),
    ),

    // სრული ხელშეკრულება: იგივე ტექსტი ერთად, ამიტომ პრიორიტეტიც იგივეა
    ...entry("/agreement", { priority: 0.3, changeFrequency: "yearly" }),
  ];
}
