import { getPayload, type Where } from "payload";
import config from "@payload-config";

import { cmsCache } from "@/lib/cms/cache";
import { translated } from "@/utilities/findByLocalizedSlug";
import type { Media, Service } from "../../../payload-types";

export interface RelatedItem {
  title: string;
  href: string;
  image?: string;
  description?: string;
}

// All have drafts enabled.
type RelatedCollection = "industries" | "services" | "solutions";

// Three random docs from `collection` other than `excludeId`, for the
// "Check other …" section at the end of a detail page. The pick is made
// inside the cache, so it stays the same until the collection changes (or
// the cache expires) rather than changing on every request — which keeps
// the detail pages prerendered.
export async function getRelated(
  collection: RelatedCollection,
  locale: string,
  excludeId: number,
): Promise<RelatedItem[]> {
  "use cache";
  cmsCache(collection, "media");
  const payload = await getPayload({ config });

  // Local API bypasses access control, so hide drafts explicitly.
  const where: Where = { ...translated, id: { not_equals: excludeId } };
  where._status = { equals: "published" };

  const { docs } = await payload.find({
    collection,
    locale: locale as "en" | "bg",
    where,
    depth: 1,
    pagination: false,
  });

  // Fisher–Yates shuffle, then take the first three.
  for (let i = docs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [docs[i], docs[j]] = [docs[j], docs[i]];
  }

  return docs.slice(0, 3).map((doc) => ({
    title: "title" in doc ? doc.title : doc.name,
    href: `/${collection}/${doc.slug ?? doc.id}`,
    image:
      doc.image && typeof doc.image === "object"
        ? ((doc.image as Media).url ?? undefined)
        : undefined,
    description: doc.meta?.description ?? undefined,
  }));
}

const mediaUrl = (image: unknown) =>
  image && typeof image === "object" ? ((image as Media).url ?? undefined) : undefined;

// The case studies that list `serviceId` among their services, newest
// first, for the "Results from this service" section of a service page.
export async function getServiceCaseStudies(
  serviceId: number,
  locale: string,
): Promise<RelatedItem[]> {
  "use cache";
  cmsCache("case-studies", "media");
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: "case-studies",
    locale: locale as "en" | "bg",
    where: { ...translated, services: { contains: serviceId } },
    depth: 1,
    limit: 3,
    sort: "-publishedAt",
    select: { title: true, slug: true, image: true, overview: true, meta: { description: true } },
  });
  return docs.map((doc) => ({
    title: doc.title,
    href: `/case-studies/${doc.slug ?? doc.id}`,
    image: mediaUrl(doc.image),
    description: doc.meta?.description ?? doc.overview ?? undefined,
  }));
}

// A case study's services as related links.
export function serviceLinks(services: unknown[] | null | undefined): RelatedItem[] {
  return (services ?? [])
    .filter(
      (service): service is Service =>
        typeof service === "object" && service !== null && (service as Service)._status === "published",
    )
    .map((service) => ({
      title: service.name,
      href: `/services/${service.slug ?? service.id}`,
      image: mediaUrl(service.image),
      description: service.meta?.description ?? undefined,
    }));
}

// The three newest published events other than `excludeId`, for the "More
// events" section of an event page (so no event page is a dead end).
export async function getOtherEvents(locale: string, excludeId: number): Promise<RelatedItem[]> {
  "use cache";
  cmsCache("events", "media");
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: "events",
    locale: locale as "en" | "bg",
    where: { ...translated, _status: { equals: "published" }, id: { not_equals: excludeId } },
    depth: 1,
    limit: 3,
    sort: "-startDate",
    select: { title: true, slug: true, image: true, excerpt: true, meta: { description: true } },
  });
  return docs.map((doc) => ({
    title: doc.title,
    href: `/events-and-media/${doc.slug ?? doc.id}`,
    image: mediaUrl(doc.image),
    description: doc.excerpt ?? doc.meta?.description ?? undefined,
  }));
}
