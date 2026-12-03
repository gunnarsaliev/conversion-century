import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { BLOG_CATEGORIES, isBlogCategory } from "@/lib/blog-categories";
import { getListingPageCounts } from "@/lib/cms/page-counts";
import { pageParam, pagedParams } from "@/lib/pagination";
import { BlogListing, blogListingMetadata } from "../../../blog-listing";

// /blog?page=N and /blog/<category>?page=N (N >= 2), rewritten here by
// src/proxy.ts so the page number is a param and the page is prerendered
// (see src/lib/pagination.ts). `all` is the whole blog. Not a public URL:
// the proxy 404s requests for it.

type PagedBlogProps = {
  params: Promise<{ locale: string; category: string; page: string }>;
};

const ALL = "all";

function categoryOf(value: string) {
  if (value === ALL) return undefined;
  if (!isBlogCategory(value)) notFound();
  return value;
}

export async function generateStaticParams({ params }: { params: { locale: string } }) {
  const counts = await getListingPageCounts();
  return [ALL, ...BLOG_CATEGORIES].flatMap((category) => {
    const key = `${params.locale}/blog${category === ALL ? "" : `/${category}`}`;
    // Single-page categories get no placeholder: `all` always supplies one.
    if (category !== ALL && (counts[key] ?? 1) < 2) return [];
    return pagedParams(counts[key]).map((page) => ({ category, page }));
  });
}

export async function generateMetadata({ params }: PagedBlogProps) {
  const { category, page } = await params;
  return blogListingMetadata(pageParam(page), categoryOf(category));
}

export default async function PagedBlogPage({ params }: PagedBlogProps) {
  const { locale, category, page } = await params;
  setRequestLocale(locale);
  return <BlogListing locale={locale} page={pageParam(page)} category={categoryOf(category)} />;
}
