import { getListingPageCounts } from "@/lib/cms/page-counts";
import { pageParam, pagedParams } from "@/lib/pagination";
import { EventsAndMedia, eventsMetadata } from "../../events-listing";

// /events-and-media?page=N (N >= 2), rewritten here by src/proxy.ts so the
// page number is a param (see src/lib/pagination.ts). Not a public URL: the
// proxy 404s requests for it.

type PagedEventsProps = {
  params: Promise<{ locale: string; page: string }>;
};

export async function generateStaticParams({ params }: { params: { locale: string } }) {
  const counts = await getListingPageCounts();
  return pagedParams(counts[`${params.locale}/events-and-media`]).map((page) => ({ page }));
}

export async function generateMetadata({ params }: PagedEventsProps) {
  const { page } = await params;
  return eventsMetadata(pageParam(page));
}

export default async function PagedEventsPage({ params }: PagedEventsProps) {
  const { locale, page } = await params;
  return <EventsAndMedia locale={locale} page={pageParam(page)} />;
}
