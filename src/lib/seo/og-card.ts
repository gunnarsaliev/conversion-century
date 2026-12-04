import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

import { SITE_URL } from "./site";

// Generated social share cards (src/app/og-card.png/route.tsx) for pages
// without a CMS image: the page title on a branded 1200×630 card.
//
// The title comes in the query string, so the URL is signed: without it,
// anyone could make cards with any text on our domain and branding.

const MAX_TITLE = 110;

// The page's name without the " | CC" brand suffix (the card shows the brand).
export function ogCardTitle(title: string) {
  const name = title.replace(/\s*\|\s*CC\s*$/, "").trim();
  return name.length > MAX_TITLE ? `${name.slice(0, MAX_TITLE - 1).trimEnd()}…` : name;
}

function sign(title: string) {
  return createHmac("sha256", process.env.PAYLOAD_SECRET ?? "")
    .update(`og-card:${title}`)
    .digest("base64url")
    .slice(0, 22);
}

export function ogCardUrl(title: string) {
  const text = ogCardTitle(title);
  const params = new URLSearchParams({ title: text, s: sign(text) });
  return `${SITE_URL}/og-card.png?${params}`;
}

export function verifyOgCard(title: string, signature: string) {
  const expected = Buffer.from(sign(title));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
