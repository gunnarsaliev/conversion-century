"use client";

import { BrainIcon, ChevronDownIcon, DotIcon, type LucideIcon } from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Chain of thought — adapted from shadcn-admin (ai-elements/chain-of-thought),
// itself from Vercel AI Elements. A collapsible list of the agent's steps.
// Base UI marks the open trigger with data-panel-open (Radix: data-state).
// ---------------------------------------------------------------------------

function ChainOfThought({ className, defaultOpen = false, ...props }: React.ComponentProps<typeof Collapsible>) {
  return <Collapsible className={cn("not-prose w-full", className)} defaultOpen={defaultOpen} {...props} />;
}

function ChainOfThoughtHeader({ children, className, ...props }: React.ComponentProps<typeof CollapsibleTrigger>) {
  return (
    <CollapsibleTrigger
      className={cn(
        "group/cot text-muted-foreground hover:text-foreground flex w-full items-center gap-2 text-sm transition-colors",
        className,
      )}
      {...props}
    >
      <BrainIcon className="size-4 shrink-0" aria-hidden="true" />
      <span className="flex-1 text-left">{children}</span>
      <ChevronDownIcon
        className="size-4 shrink-0 transition-transform group-data-[panel-open]/cot:rotate-180"
        aria-hidden="true"
      />
    </CollapsibleTrigger>
  );
}

function ChainOfThoughtContent({ className, ...props }: React.ComponentProps<typeof CollapsibleContent>) {
  return <CollapsibleContent className={cn("mt-3 space-y-3 outline-none", className)} {...props} />;
}

const stepStatusStyles = {
  active: "text-foreground",
  complete: "text-muted-foreground",
  pending: "text-muted-foreground/50",
};

function ChainOfThoughtStep({
  children,
  className,
  description,
  icon: Icon = DotIcon,
  label,
  status = "complete",
  ...props
}: React.ComponentPropsWithoutRef<"div"> & {
  description?: React.ReactNode;
  icon?: LucideIcon;
  label: React.ReactNode;
  status?: keyof typeof stepStatusStyles;
}) {
  return (
    <div
      className={cn(
        "animate-in fade-in-0 slide-in-from-top-2 flex gap-2 text-sm motion-reduce:animate-none",
        stepStatusStyles[status],
        className,
      )}
      {...props}
    >
      <div className="relative mt-0.5 shrink-0">
        <Icon className={cn("size-4", status === "active" && Icon !== DotIcon && "animate-spin")} aria-hidden="true" />
        <span className="bg-border absolute top-6 bottom-0 left-1/2 w-px -translate-x-1/2" />
      </div>
      <div className="min-w-0 flex-1 space-y-2 pb-1">
        <div>{label}</div>
        {description ? <div className="text-muted-foreground text-xs leading-5">{description}</div> : null}
        {children}
      </div>
    </div>
  );
}

function ChainOfThoughtSearchResults({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  return <div className={cn("flex flex-wrap items-center gap-1.5", className)} {...props} />;
}

function ChainOfThoughtSearchResult({ className, ...props }: React.ComponentProps<typeof Badge>) {
  return <Badge variant="secondary" className={cn("gap-1 px-2 py-0.5 text-xs font-normal", className)} {...props} />;
}

export {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
  ChainOfThoughtSearchResult,
  ChainOfThoughtSearchResults,
  ChainOfThoughtStep,
};
