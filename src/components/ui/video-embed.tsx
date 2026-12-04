"use client";

import { useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";
import { cn } from "cn";

// A YouTube or Vimeo video as a still image with a play button. The player
// (and its scripts and cookies) loads only once the visitor clicks, so the
// page's first paint carries none of it.
//
//   <VideoEmbed provider="youtube" id="dQw4w9WgXcQ" title="Web Summit 2025 talk" />
//   <VideoEmbed provider="vimeo" id="76979871" title="…" thumbnail="https://media.cc-hub.online/…" />
//
// YouTube's own thumbnail is used unless `thumbnail` is given; Vimeo has no
// fixed thumbnail URL, so pass one (e.g. a CMS upload).

type VideoEmbedProps = {
  provider: "youtube" | "vimeo";
  id: string;
  /** Names the video for screen readers and the iframe. */
  title: string;
  thumbnail?: string;
  className?: string;
  /** Responsive image sizes for the thumbnail. */
  sizes?: string;
};

const playerUrl = (provider: VideoEmbedProps["provider"], id: string) =>
  provider === "youtube"
    ? // The no-cookie domain: no tracking cookies until playback.
      `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`
    : `https://player.vimeo.com/video/${encodeURIComponent(id)}?autoplay=1&dnt=1`;

export function VideoEmbed({
  provider,
  id,
  title,
  thumbnail,
  className,
  sizes = "(min-width: 1024px) 800px, 100vw",
}: VideoEmbedProps) {
  const [playing, setPlaying] = useState(false);
  const still =
    thumbnail ??
    (provider === "youtube" ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg` : undefined);

  return (
    <div className={cn("relative aspect-video overflow-hidden rounded-lg bg-muted", className)}>
      {playing ? (
        <iframe
          src={playerUrl(provider, id)}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="group absolute inset-0 size-full cursor-pointer"
        >
          <span className="sr-only">{title}</span>
          {still && (
            <Image src={still} alt="" fill sizes={sizes} className="object-cover" />
          )}
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-white transition group-hover:scale-110 group-hover:bg-primary"
          >
            <Play className="ml-1 size-7 fill-current" />
          </span>
        </button>
      )}
    </div>
  );
}
