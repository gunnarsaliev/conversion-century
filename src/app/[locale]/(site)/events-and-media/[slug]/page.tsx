import { cache } from "react";
import { EXTERNAL_LINK_REL } from "@/lib/external-link";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PostRichText } from "@/components/blog-rich-text";
import { EventPill } from "@/components/event-card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatEventDate, getEventImage } from "@/lib/events";
import { slugStaticParams } from "@/lib/cms/slugs";
import { findByLocalizedSlug } from "@/utilities/findByLocalizedSlug";
import { JsonLd } from "@/components/json-ld";
import { buildMetadata, mediaImage, truncate } from "@/lib/seo/metadata";
import { localizedDocPath, pageBreadcrumbs } from "@/lib/seo/pages";
import { graph, articleSchema, eventSchema } from "@/lib/seo/schema";
import { toLocale } from "@/lib/seo/site";
import { getOtherEvents } from "@/lib/cms/related";
import { RelatedLinks } from "@/components/related-links";

type EventDetailPageProps = {
  params: Promise<{ locale: string; slug: string }>;
};

// Conferences/webinars/workshops are real events (schema.org Event);
// podcasts, interviews and press are published media (Article).
const LIVE_EVENT_TYPES = new Set(["conference", "webinar", "workshop"]);

// Local API bypasses access control, so hide drafts explicitly.
const getEvent = cache(async (slug: string, locale: string) => {
  const event = await findByLocalizedSlug("events", slug, locale);
  return event?._status === "published" ? event : null;
});

// Published docs are prerendered at build; new ones render on first visit
// and are then cached.
export const generateStaticParams = slugStaticParams("events");

export async function generateMetadata({
  params,
}: EventDetailPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const event = await getEvent(slug, locale);

  if (!event) return {};

  const isArticle = !LIVE_EVENT_TYPES.has(event.type);
  return buildMetadata({
    title: event.meta?.title || event.title,
    description: event.meta?.description || truncate(event.excerpt),
    path: await localizedDocPath("events", event.id, "/events-and-media"),
    locale: toLocale(locale),
    image: mediaImage(event.meta?.image) ?? mediaImage(event.image),
    noindex: event.meta?.noindex,
    type: isArticle ? "article" : "website",
    publishedTime: isArticle ? event.startDate : undefined,
  });
}

export default async function EventDetailPage({ params }: EventDetailPageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Events");
  const event = await getEvent(slug, locale);

  if (!event) {
    notFound();
  }

  const image = getEventImage(event);

  const seoLocale = toLocale(locale);
  const path = await localizedDocPath("events", event.id, "/events-and-media");
  const description = event.meta?.description || event.excerpt;
  const otherEvents = await getOtherEvents(locale, event.id);

  return (
    <article className="mx-auto max-w-4xl px-4 py-16 sm:px-6 md:py-24 lg:px-8">
      <JsonLd
        data={graph(
          await pageBreadcrumbs(seoLocale, ["eventsAndMedia", { name: event.title, path }]),
          LIVE_EVENT_TYPES.has(event.type)
            ? eventSchema({
                locale: seoLocale,
                path,
                name: event.title,
                description,
                image: image?.url,
                startDate: event.startDate,
                endDate: event.endDate,
                location: event.location,
                externalUrl: event.externalUrl,
              })
            : articleSchema({
                locale: seoLocale,
                path,
                headline: event.title,
                description,
                image: image?.url,
                datePublished: event.startDate,
                dateModified: event.updatedAt,
              }),
        )}
      />
      <p className="text-sm font-semibold text-primary-700">
        {t(`types.${event.type}`)}
      </p>
      <h1 className="mt-2 text-3xl leading-tight font-semibold tracking-[-1px] sm:text-5xl">
        {event.title}
      </h1>
      {event.excerpt && (
        <p className="mt-4 text-lg text-muted-foreground">{event.excerpt}</p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <EventPill icon={<CalendarDays className="h-4 w-4" />}>
          {formatEventDate(event, locale)}
        </EventPill>
        {event.location && (
          <EventPill icon={<MapPin className="h-4 w-4" />}>
            {event.location}
          </EventPill>
        )}
        {event.externalUrl && (
          <a
            data-cta="event_external_link"
            data-cta-location="event_page"
            href={event.externalUrl}
            target="_blank"
            rel={EXTERNAL_LINK_REL}
            className={cn(buttonVariants(), "ml-auto rounded-full")}
          >
            {t("learnMore")}
            <ArrowUpRight className="size-4" />
          </a>
        )}
      </div>

      {image && (
        <div className="relative mt-10 aspect-video w-full overflow-hidden rounded-xl">
          <Image
            src={image.url}
            alt={image.alt ?? event.title}
            fill
            preload
            sizes="(min-width: 896px) 896px, 100vw"
            className="object-cover"
          />
        </div>
      )}

      {event.content && (
        <div className="prose dark:prose-invert mt-10 max-w-none">
          <PostRichText data={event.content} locale={locale as "en" | "bg"} />
        </div>
      )}

      <RelatedLinks heading={t("moreEvents")} items={otherEvents} className="mt-16 border-t pt-12" />
    </article>
  );
}
