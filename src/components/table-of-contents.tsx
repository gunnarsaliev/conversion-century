"use client";

import { useEffect, useState } from "react";
import { cn } from "cn";
import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";

import { extractHeadings } from "@/lib/extract-headings";

interface TableOfContentsProps {
  content: SerializedEditorState;
  locale?: "en" | "bg";
  className?: string;
}

const TITLE: Record<"en" | "bg", string> = {
  en: "ON THIS PAGE",
  bg: "Съдържание на статията",
};

const TableOfContents = ({
  content,
  locale = "en",
  className,
}: TableOfContentsProps) => {
  const headings = extractHeadings(content, locale);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      { root: null, rootMargin: "0px", threshold: 1 },
    );

    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((el): el is HTMLElement => el !== null);

    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
    // Only re-run if the set of heading ids actually changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headings.map((h) => h.id).join("|")]);

  if (headings.length === 0) return null;

  const minLevel = Math.min(...headings.map((h) => h.level));

  return (
    <nav className={cn("mt-2 lg:mt-4", className)}>
      <span className="text-xs font-medium">{TITLE[locale]}</span>
      <ul className="mt-2 space-y-1">
        {headings.map((heading) => (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              style={{
                paddingLeft: `${(heading.level - minLevel) * 0.75}rem`,
              }}
              // Entries fit on one line; the full text shows on hover.
              title={heading.text}
              onClick={(event) => {
                const target = document.getElementById(heading.id);
                if (!target) return;
                event.preventDefault();
                const reduceMotion = window.matchMedia(
                  "(prefers-reduced-motion: reduce)",
                ).matches;
                target.scrollIntoView({
                  behavior: reduceMotion ? "auto" : "smooth",
                  block: "start",
                });
                // Keep the #hash in the URL, as a plain anchor jump would.
                history.replaceState(null, "", `#${heading.id}`);
              }}
              className={cn(
                "block py-1 transition-colors duration-200",
                activeId === heading.id
                  ? "text-muted-foreground lg:text-primary"
                  : "text-muted-foreground hover:text-primary",
              )}
            >
              {/* Clamp an inner span: on the padded link itself, overflow is
                  clipped at the padding edge and the next line peeks through. */}
              <span className="line-clamp-1">{heading.text}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export { TableOfContents };
