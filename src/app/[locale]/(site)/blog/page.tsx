import { setRequestLocale } from "next-intl/server";

import { BlogListing, blogListingMetadata } from "./blog-listing";

// The old `?category=` URLs are redirected to /blog/<category> in
// next.config.mjs. Page 1 only; ?page=N is blog/paged/all/[page].

type BlogPageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata() {
  return blogListingMetadata(1);
}

export default async function BlogPage({ params }: BlogPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <BlogListing locale={locale} page={1} />;
}
