import { getListingPageCounts } from "@/lib/cms/page-counts";
import { pageParam, pagedParams } from "@/lib/pagination";
import { AuthorProfile, authorMetadata } from "../../../author-page";

// /authors/<slug>?page=N (N >= 2), rewritten here by src/proxy.ts so the
// page number is a param (see src/lib/pagination.ts). Not a public URL: the
// proxy 404s requests for it.

type PagedAuthorProps = {
  params: Promise<{ locale: string; slug: string; page: string }>;
};

export async function generateStaticParams({ params }: { params: { locale: string } }) {
  const counts = await getListingPageCounts();
  const prefix = `${params.locale}/authors/`;
  const params_ = Object.entries(counts).flatMap(([key, count]) =>
    key.startsWith(prefix) && count > 1
      ? pagedParams(count).map((page) => ({ slug: key.slice(prefix.length), page }))
      : [],
  );
  // Cache Components needs at least one; it 404s.
  return params_.length > 0 ? params_ : [{ slug: "_", page: "2" }];
}

export async function generateMetadata({ params }: PagedAuthorProps) {
  const { locale, slug, page } = await params;
  return authorMetadata(locale, slug, pageParam(page));
}

export default async function PagedAuthorPage({ params }: PagedAuthorProps) {
  const { locale, slug, page } = await params;
  return <AuthorProfile locale={locale} slug={slug} page={pageParam(page)} />;
}
