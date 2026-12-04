"use client";

import { ArrowUp, Square } from "lucide-react";
import * as React from "react";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// AI chat composer — adapted from shadcn-admin (ai-chat/ai-chat-composer.tsx)
// ---------------------------------------------------------------------------
//
// Radix → Base UI (`render` instead of `asChild`), and the template's
// --ai-composer-* variables replaced with the project's theme tokens.
// `placement="home"`: the centered first-question card; "thread": pinned
// under a conversation. Enter sends, Shift+Enter adds a line.

type AiChatComposerDensity = "compact" | "default";
type AiChatComposerPlacement = "home" | "thread";

const AiChatComposerContext = React.createContext<{
  density: AiChatComposerDensity;
  placement: AiChatComposerPlacement;
}>({ density: "default", placement: "thread" });

function handleAiChatComposerKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }
}

function AiChatComposer({
  children,
  className,
  density = "default",
  placement = "thread",
  rail,
  ...props
}: React.ComponentProps<"form"> & {
  density?: AiChatComposerDensity;
  placement?: AiChatComposerPlacement;
  // A strip under the box (context, notes).
  rail?: React.ReactNode;
}) {
  const contextValue = React.useMemo(() => ({ density, placement }), [density, placement]);

  return (
    <AiChatComposerContext.Provider value={contextValue}>
      <form
        data-density={density}
        data-placement={placement}
        className={cn("relative mx-auto w-full", placement === "home" ? "max-w-[720px]" : "max-w-2xl", className)}
        {...props}
      >
        <TooltipProvider delay={300}>
          <InputGroup
            className={cn(
              "h-auto flex-col items-stretch bg-white transition-[border-color,box-shadow] duration-200 dark:bg-background",
              density === "compact"
                ? "gap-2.5 rounded-[22px] p-3.5 shadow-sm has-[[data-slot=input-group-control]:focus-visible]:border-ring has-[[data-slot=input-group-control]:focus-visible]:ring-0"
                : "gap-0 rounded-2xl shadow-sm has-[[data-slot=input-group-control]:focus-visible]:ring-3 has-[[data-slot=input-group-control]:focus-visible]:ring-ring/30",
            )}
          >
            {children}
          </InputGroup>
        </TooltipProvider>
        {rail}
      </form>
    </AiChatComposerContext.Provider>
  );
}

function AiChatComposerEditor({
  className,
  onKeyDown,
  submitOnEnter = true,
  ...props
}: React.ComponentProps<typeof InputGroupTextarea> & { submitOnEnter?: boolean }) {
  const { density } = React.useContext(AiChatComposerContext);

  return (
    <InputGroupTextarea
      autoComplete="off"
      name="message"
      rows={1}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (!event.defaultPrevented && submitOnEnter) handleAiChatComposerKeyDown(event);
      }}
      className={cn(
        "placeholder:text-muted-foreground/60 max-h-60 overflow-y-auto [field-sizing:content]",
        density === "compact" ? "min-h-[68px] px-2 py-2 text-sm leading-5" : "min-h-22 px-4 pt-4 pb-2.5 text-sm leading-6",
        className,
      )}
      {...props}
    />
  );
}

function AiChatComposerToolbar({ className, ...props }: React.ComponentProps<typeof InputGroupAddon>) {
  const { density } = React.useContext(AiChatComposerContext);

  return (
    <InputGroupAddon
      align="block-end"
      className={cn(
        "grid w-full cursor-default grid-cols-[minmax(0,1fr)_auto] items-center gap-2",
        density === "compact" ? "p-0" : "px-3 pt-0 pb-3",
        className,
      )}
      {...props}
    />
  );
}

function AiChatComposerToolbarGroup({
  className,
  side = "start",
  ...props
}: React.ComponentProps<"div"> & { side?: "end" | "start" }) {
  return (
    <div
      data-side={side}
      className={cn("flex min-w-0 items-center gap-1", side === "end" && "justify-self-end", className)}
      {...props}
    />
  );
}

// An icon button with a tooltip; the label doubles as its accessible name.
function AiChatComposerAction({
  children,
  className,
  label,
  ...props
}: React.ComponentProps<typeof InputGroupButton> & { label: string }) {
  const { density } = React.useContext(AiChatComposerContext);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <InputGroupButton
            size="icon-sm"
            aria-label={label}
            className={cn(density === "compact" && "size-7 rounded-lg", className)}
            {...props}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

// Send, or Stop while an answer is coming in.
function AiChatComposerSubmit({
  className,
  disabled,
  busy = false,
  onStop,
  sendLabel,
  stopLabel,
}: {
  className?: string;
  disabled?: boolean;
  busy?: boolean;
  onStop?: () => void;
  sendLabel: string;
  stopLabel: string;
}) {
  const { density } = React.useContext(AiChatComposerContext);
  const radius = density === "compact" ? "rounded-lg" : "rounded-full";

  if (busy) {
    return (
      <AiChatComposerAction
        type="button"
        label={stopLabel}
        variant="outline"
        onClick={onStop}
        disabled={!onStop}
        className={cn(radius, className)}
      >
        <Square className="size-3 fill-current" aria-hidden="true" />
      </AiChatComposerAction>
    );
  }

  return (
    <AiChatComposerAction
      type="submit"
      label={sendLabel}
      variant="default"
      disabled={disabled}
      className={cn(radius, className)}
    >
      <ArrowUp aria-hidden="true" />
    </AiChatComposerAction>
  );
}

function AiChatComposerRail({ className, ...props }: React.ComponentProps<"div">) {
  const { density } = React.useContext(AiChatComposerContext);

  return (
    <div
      className={cn(
        "bg-muted/45 text-muted-foreground flex items-center gap-4 rounded-b-xl px-3 pt-1 text-xs",
        density === "compact" ? "mx-4 -mt-1 min-h-9" : "mx-5 -mt-1 min-h-10",
        className,
      )}
      {...props}
    />
  );
}

export {
  AiChatComposer,
  AiChatComposerAction,
  AiChatComposerEditor,
  AiChatComposerRail,
  AiChatComposerSubmit,
  AiChatComposerToolbar,
  AiChatComposerToolbarGroup,
};
