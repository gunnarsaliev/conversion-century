import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

import { SITE_NAME } from "@/lib/seo/site";
import { verifyOgCard } from "@/lib/seo/og-card";

// A page's social share card (1200×630): its title on the brand colours.
// Linked from og:image by buildMetadata for pages without a CMS image, with a
// signed ?title= (src/lib/seo/og-card.ts). A dotted path, so src/proxy.ts
// never locale-rewrites or login-gates it, and outside /api, which
// robots.txt blocks (LinkedIn's crawler obeys it).

// Montserrat Bold, the site's font, in two subsets (Bulgarian titles need
// Cyrillic). Separate names, so each is a fallback for the other's glyphs.
const fonts = Promise.all(
  ["latin", "cyrillic"].map(async (subset) => ({
    name: `Montserrat ${subset}`,
    data: await readFile(join(process.cwd(), `assets/fonts/montserrat-${subset}-700.ttf`)),
    weight: 700 as const,
    style: "normal" as const,
  })),
);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const title = searchParams.get("title") ?? "";
  if (!title || !verifyOgCard(title, searchParams.get("s") ?? "")) {
    return new Response("Not found", { status: 404 });
  }

  const size = title.length > 70 ? 56 : title.length > 40 ? 68 : 80;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #12271c 0%, #2f6b46 100%)",
          color: "white",
          fontFamily: "Montserrat latin, Montserrat cyrillic",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 20, height: 20, borderRadius: 10, background: "#c9f27b" }} />
          <div style={{ fontSize: 34, letterSpacing: -0.5 }}>{SITE_NAME}</div>
        </div>
        <div style={{ display: "flex", fontSize: size, lineHeight: 1.08, letterSpacing: -1.5, maxWidth: 1000 }}>
          {title}
        </div>
        <div style={{ display: "flex", fontSize: 26, opacity: 0.75 }}>conversion-century.com</div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: await fonts,
      headers: {
        // The same signed URL always renders the same card.
        "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable",
      },
    },
  );
}
