import type { MetadataRoute } from "next";

import { IS_INDEXABLE, SITE_URL } from "@/lib/seo/site";

// Internal areas, in both the unprefixed (en) and /bg forms. Private client
// offers sit behind the login gate (src/proxy.ts) and carry noindex.
const PRIVATE_PATHS = [
  "/admin",
  "/api",
  "/tools",
  "/dashboard",
  "/docs",
  "/login",
  "/offers",
  "/offer",
  "/special-offer",
];

// AI crawlers, all allowed: the search and answer bots (OAI-SearchBot,
// ChatGPT-User, Claude-SearchBot, PerplexityBot, …) so the site can be cited,
// and the training bots (GPTBot, ClaudeBot, Google-Extended, …) so the models
// themselves know the brand. Named explicitly to make the choice visible;
// they'd follow the "*" group anyway.
const AI_BOTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "GPTBot",
  "ClaudeBot",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "Meta-ExternalAgent",
  "Bytespider",
];

export default function robots(): MetadataRoute.Robots {
  if (!IS_INDEXABLE) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  const disallow = [...PRIVATE_PATHS, ...PRIVATE_PATHS.map((path) => `/bg${path}`)];

  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      // A crawler follows only its own group, so the private paths are
      // repeated here.
      { userAgent: AI_BOTS, allow: "/", disallow },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
