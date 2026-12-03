import { EventsAndMedia, eventsMetadata } from "./events-listing";

// Page 1; ?page=N is events-and-media/paged/[page].

export function generateMetadata() {
  return eventsMetadata(1);
}

export default async function EventsAndMediaPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <EventsAndMedia locale={locale} page={1} />;
}
