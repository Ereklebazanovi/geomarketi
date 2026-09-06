import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { displayCase, isLocale, t, truncateForMeta } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { getBlogPostBySlug, getBlogPosts } from "@/lib/server-data";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { NOT_FOUND_METADATA, SITE_URL } from "@/lib/site";
import { DEFAULT_LOCALE, LOCALES } from "@/types";

export const revalidate = 1800;

export async function generateStaticParams() {
  const posts = await getBlogPosts();
  return LOCALES.flatMap((locale) => posts.map((post) => ({ locale, slug: post.slug })));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/blog/[slug]">): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const post = await getBlogPostBySlug(slug);

  if (!post) return NOT_FOUND_METADATA;

  const title = t(post.title, locale);
  const description = truncateForMeta(t(post.excerpt, locale));

  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}/blog/${slug}`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/blog/${slug}`])),
    },
    openGraph: {
      type: "article",
      title,
      description,
      url: `/${locale}/blog/${slug}`,
      ...(post.coverImage ? { images: [post.coverImage] } : {}),
      publishedTime: post.publishedAt ? new Date(post.publishedAt).toISOString() : undefined,
    },
  };
}

function formatDate(ms: number, locale: string): string {
  if (!ms) return "";
  return new Intl.DateTimeFormat(`${locale}-GE`, { dateStyle: "long" }).format(new Date(ms));
}

export default async function BlogPostPage({ params }: PageProps<"/[locale]/blog/[slug]">) {
  const { locale: raw, slug } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  const post = await getBlogPostBySlug(slug);
  if (!post) notFound();

  const title = t(post.title, locale);

  /*
    ⚠ HTML ბაზიდან მოდის და ბრაუზერში სრული უფლებით სრულდება. წესები
    ჩაწერას მხოლოდ ადმინს უშვებს, მაგრამ ეს არ იცავს მოპარული ანგარიშისგან
    ან სადმე დაკოპირებული ტექსტის შემთხვევითი ჩასმისგან.
  */
  const body = sanitizeHtml(t(post.body, locale));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: title,
    description: t(post.excerpt, locale),
    ...(post.coverImage ? { image: post.coverImage } : {}),
    ...(post.publishedAt ? { datePublished: new Date(post.publishedAt).toISOString() } : {}),
    mainEntityOfPage: `${SITE_URL}/${locale}/blog/${slug}`,
    publisher: { "@type": "Organization", name: "Geo Marti" },
  };

  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Link
        href={`/${locale}/blog`}
        className="mb-5 inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-accent"
      >
        <ChevronLeft className="h-4 w-4" />
        {s.blog.backToList}
      </Link>

      <header className="mb-6">
        <h1 className="font-display text-2xl leading-tight text-ink lg:text-4xl">{displayCase(title)}</h1>
        {post.publishedAt > 0 && (
          <time className="mt-3 block text-sm text-muted">
            {s.blog.published}: {formatDate(post.publishedAt, locale)}
          </time>
        )}
      </header>

      {post.coverImage && (
        <div className="relative mb-8 aspect-16/9 overflow-hidden rounded-lg bg-surface-alt">
          <Image
            src={post.coverImage}
            alt={title}
            fill
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover"
            priority
          />
        </div>
      )}

      <div
        className="blog-body text-base leading-relaxed text-body"
        dangerouslySetInnerHTML={{ __html: body }}
      />
    </article>
  );
}
