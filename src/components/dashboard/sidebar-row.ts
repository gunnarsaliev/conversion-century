import { cn } from "@/lib/utils";

// One row of the dashboard sidebar: page, client or session.
export const sidebarRowClassName = cn(
  "h-8.5 gap-2.5 rounded-lg px-2 text-sm text-sidebar-foreground/85 transition-colors",
  "hover:bg-sidebar-accent hover:text-sidebar-foreground",
  "data-active:bg-sidebar-accent data-active:font-medium data-active:text-sidebar-foreground",
  "data-popup-open:bg-sidebar-accent [&_svg]:stroke-[1.75]",
);

// Long names fade out instead of ending in "…".
export const sidebarFadeClassName =
  "min-w-0 flex-1 overflow-hidden mask-r-from-[calc(100%-1.25rem)] text-clip! whitespace-nowrap";

export const sidebarHeadingClassName = "text-[13px] font-medium text-sidebar-foreground/60";
