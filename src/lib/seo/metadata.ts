import type { Metadata } from "next";

import {
  IS_INDEXABLE,
  OG_LOCALES,
  SITE_NAME,
  absoluteUrl,
  alternateLanguages,
  localesOf,
  localizedUrl,
  type Locale,
  type LocalizedPath,
} from "./site";
import { ogCardUrl } from "./og-card";

type BuildMetadataOptions = {
  title: string;
  description?: string | null;
  path: LocalizedPath;
  locale: Locale;
  image?: { url: string; alt?: string | null; width?: number | null; height?: number | null } | null;
  type?: "website" | "article";
  publishedTime?: string | null;
  modifiedTime?: string | null;
  // Per-page opt-out (the SEO group's "Hide from search engines").
  noindex?: boolean | null;
};

// Canonical + hreflang, Open Graph, Twitter and robots for a public page.
export function buildMetadata({
  title,
  description,
  path,
  locale,
  image,
  type = "website",
  publishedTime,
  modifiedTime,
  noindex,
}: BuildMetadataOptions): Metadata {
  const url = localizedUrl(path, locale);
  const otherLocale: Locale = locale === "bg" ? "en" : "bg";
  // Always set explicitly: page-level openGraph replaces the parent's, so
  // fall back to a generated card with the page's title (src/app/og-card.png).
  const imageUrl = image ? absoluteUrl(image.url) : undefined;
  const images = image && imageUrl
    ? [
        {
          url: imageUrl,
          alt: image.alt ?? title,
          width: image.width ?? undefined,
          height: image.height ?? undefined,
        },
      ]
    : [
        {
          url: ogCardUrl(title),
          alt: `${title} – ${SITE_NAME}`,
          width: 1200,
          height: 630,
        },
      ];

  return {
    title,
    description: description || undefined,
    alternates: {
      canonical: url,
      languages: alternateLanguages(path),
    },
    openGraph: {
      title,
      description: description || undefined,
      url,
      siteName: SITE_NAME,
      locale: OG_LOCALES[locale],
      alternateLocale: localesOf(path).includes(otherLocale)
        ? OG_LOCALES[otherLocale]
        : undefined,
      images,
      ...(type === "article"
        ? {
            type: "article",
            publishedTime: publishedTime ?? undefined,
            modifiedTime: modifiedTime ?? undefined,
          }
        : { type: "website" }),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: description || undefined,
      images: images.map((i) => i.url),
    },
    robots: { index: IS_INDEXABLE && !noindex, follow: IS_INDEXABLE },
  };
}

// Picks `{ url, alt, width, height }` out of a populated upload field.
export function mediaImage(value: unknown) {
  if (!value || typeof value !== "object" || !("url" in value)) return null;
  const media = value as {
    url?: string | null;
    alt?: string | null;
    width?: number | null;
    height?: number | null;
  };
  if (!media.url) return null;
  return { url: media.url, alt: media.alt, width: media.width, height: media.height };
}

// Meta descriptions should stay around 155 characters. Long text is cut after
// its last full sentence that fits, so the description doesn't stop
// mid-thought; when that would leave too little, it's cut at a word with "…".
const MIN_SENTENCE_CUT = 70;

export function truncate(text: string | null | undefined, max = 160) {
  if (!text) return undefined;
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const window = clean.slice(0, max + 1);
  const sentenceEnd = Math.max(
    ...[...window.matchAll(/[.!?](?=\s)/g)].map((match) => match.index + 1),
  );
  if (sentenceEnd >= MIN_SENTENCE_CUT) return clean.slice(0, sentenceEnd);
  return `${clean.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}
