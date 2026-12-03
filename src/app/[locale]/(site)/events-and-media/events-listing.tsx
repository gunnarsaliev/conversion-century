import { notFound } from "next/navigation";
import { cacheLife } from "next/cache";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getPayload } from "payload";
import config from "@payload-config";

import { cmsCache } from "@/lib/cms/cache";
import { EventCard } from "@/components/event-card";
import { PaginationNav } from "@/components/pagination-nav";
import {
  formatEventDate,
  getEventImage,
  splitEventsByTime,
} from "@/lib/events";
import type { Event } from "../../../../../payload-types";
import { StaticPageJsonLd } from "@/components/static-page-json-ld";
import { staticPageMetadata } from "@/lib/seo/pages";
import { PAGE_SIZE, paginatedMetadata } from "@/lib/pagination";
import { translated } from "@/utilities/findByLocalizedSlug";

// /events-and-media and its ?page=N pages (events-and-media/paged/[page], see
// src/lib/pagination.ts). Prerendered, listing included (see
// getEventListing).

export async function eventsMetadata(page: number) {
  const t = await getTranslations("Pagination");
  return paginatedMetadata(
    await staticPageMetadata("eventsAndMedia"),
    page,
    t("page", { page }),
  );
}

// Cached across requests; refreshed when an event changes.
async function getEvents(locale: string, page: number) {
  "use cache";
  cmsCache("events", "media");
  const payload = await getPayload({ config });
  return payload.find({
    collection: "events",
    locale: locale as "en" | "bg",
    // Local API bypasses access control, so filter out drafts explicitly.
    where: { _status: { equals: "published" }, ...translated },
    depth: 1,
    limit: PAGE_SIZE,
    page,
    sort: "-startDate",
  });
}

// The page's events split into upcoming and past. Which is which depends on
// the time, so this cache entry lives an hour (inside the CMS tags), instead
// of the listing waiting for each request: the page stays prerendered.
async function getEventListing(locale: string, page: number) {
  "use cache";
  cmsCache("events", "media");
  cacheLife("hours");
  const { docs, totalPages } = await getEvents(locale, page);
  // Newest start dates first, so upcoming events land on the first page(s).
  return { ...splitEventsByTime(docs), count: docs.length, totalPages };
}

export async function EventsAndMedia({ locale, page }: { locale: string; page: number }) {
  setRequestLocale(locale);
  const t = await getTranslations("Events");

  return (
    <>
      <StaticPageJsonLd page="eventsAndMedia" />
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-24 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-3xl leading-tight font-semibold tracking-[-1px] sm:text-5xl">
            {t("heading")}
          </h1>
          <h2 className="mt-4 text-lg text-muted-foreground">
            {t("description")}
          </h2>
        </div>

        <EventsListing locale={locale} page={page} />
      </div>
    </>
  );
}

async function EventsListing({ locale, page }: { locale: string; page: number }) {
  const t = await getTranslations("Events");
  const { upcoming, past, count, totalPages } = await getEventListing(locale, page);

  if (page > 1 && page > totalPages) notFound();

  const renderGrid = (items: Event[]) => (
    <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((event) => (
        <EventCard
          key={event.id}
          title={event.title}
          href={`/events-and-media/${event.slug ?? event.id}`}
          dateLabel={formatEventDate(event, locale)}
          excerpt={event.excerpt}
          image={getEventImage(event)}
          location={event.location}
          typeLabel={t(`types.${event.type}`)}
        />
      ))}
    </div>
  );

  if (count === 0) {
    return (
      <p className="mt-16 text-center text-muted-foreground">
        {t("empty")}
      </p>
    );
  }

  return (
    <>
      {upcoming.length > 0 && (
        <section className="mt-16">
          <h2 className="text-2xl font-semibold">{t("upcoming")}</h2>
          {renderGrid(upcoming)}
        </section>
      )}
      {past.length > 0 && (
        <section className="mt-16">
          {renderGrid(past)}
        </section>
      )}
      <PaginationNav
        basePath="/events-and-media"
        page={page}
        totalPages={totalPages}
      />
    </>
  );
}
