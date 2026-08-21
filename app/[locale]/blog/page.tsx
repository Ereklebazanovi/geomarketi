import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FileText } from "lucide-react";
import { isLocale, t } from "@/lib/i18n";
import { strings } from "@/lib/ui-strings";
import { getBlogPosts } from "@/lib/server-data";
import { DEFAULT_LOCALE, LOCALES } from "@/types";

export const revalidate = 1800;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/blog">): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  return {
    title: s.blog.title,
    description: s.blog.subtitle,
    alternates: {
      canonical: `/${locale}/blog`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}/blog`])),
    },
  };
}

function formatDate(ms: number, locale: string): string {
  if (!ms) return "";
  return new Intl.DateTimeFormat(`${locale}-GE`, { dateStyle: "long" }).format(new Date(ms));
}

export default async function BlogListPage({ params }: PageProps<"/[locale]/blog">) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const s = strings(locale);

  const posts = await getBlogPosts();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-8">
        <h1 className="font-display text-2xl text-ink lg:text-3xl">{s.blog.title}</h1>
        <p className="mt-2 text-base text-body">{s.blog.subtitle}</p>
      </header>

      {posts.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center">
          <FileText className="mx-auto h-7 w-7 text-muted" />
          <p className="mt-3 text-sm text-body">{s.blog.empty}</p>
        </div>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <li key={post.id}>
              <Link
                href={`/${locale}/blog/${post.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition-shadow hover:shadow-card-hover"
              >
                <div className="relative aspect-16/9 bg-surface-alt">
                  {post.coverImage ? (
                    <Image
                      src={post.coverImage}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center text-muted">
                      <FileText className="h-6 w-6" />
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  {post.publishedAt > 0 && (
                    <time className="text-2xs uppercase tracking-wide text-muted">
                      {formatDate(post.publishedAt, locale)}
                    </time>
                  )}
                  <h2 className="mt-1 text-base font-semibold text-ink transition-colors group-hover:text-accent">
                    {t(post.title, locale)}
                  </h2>
                  <p className="mt-2 line-clamp-3 text-sm text-body">{t(post.excerpt, locale)}</p>
                  <span className="mt-3 text-sm font-medium text-accent">{s.blog.readMore}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
