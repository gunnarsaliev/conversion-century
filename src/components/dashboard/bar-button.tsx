"use client";

import * as React from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

// Quiet icon buttons of the sidebar header and the mobile bar: muted until
// hovered, rounded hover tile.
const barButtonClassName = cn(
  "inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/70 md:size-7 outline-none transition-colors",
  "hover:bg-sidebar-accent hover:text-sidebar-foreground",
  "focus-visible:ring-2 focus-visible:ring-sidebar-ring",
  "data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-foreground",
  "motion-reduce:transition-none [&_svg]:size-4.5 [&_svg]:stroke-[1.75]",
);

// An icon button with a tooltip that can also name a shortcut.
const BarButton = ({
  label,
  shortcut,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { label: string; shortcut?: string }) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <button
          type="button"
          aria-label={label}
          className={cn(barButtonClassName, className)}
          {...props}
        />
      }
    >
      {children}
    </TooltipTrigger>
    <TooltipContent side="bottom">
      {label}
      {shortcut ? <span className="ml-1.5 opacity-70">{shortcut}</span> : null}
    </TooltipContent>
  </Tooltip>
);

export { BarButton, barButtonClassName };
