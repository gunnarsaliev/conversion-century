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
// One rounded card: the text on top, a toolbar below with a round send
// button. Radix → Base UI (`render` instead of `asChild`), and the template's
// --ai-composer-* variables replaced with the project's theme tokens.
// Enter sends, Shift+Enter adds a line.

function handleAiChatComposerKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }
}

function AiChatComposer({ children, className, ...props }: React.ComponentProps<"form">) {
  return (
    <form className={cn("relative w-full", className)} {...props}>
      <TooltipProvider delay={300}>
        {/* has-disabled: the send button is disabled while the box is empty,
            which shouldn't grey out the whole card. */}
        <InputGroup className="h-auto flex-col items-stretch gap-0 rounded-3xl bg-white has-disabled:bg-white has-disabled:opacity-100 dark:has-disabled:bg-background shadow-sm transition-[border-color,box-shadow] duration-200 has-[[data-slot=input-group-control]:focus-visible]:ring-3 has-[[data-slot=input-group-control]:focus-visible]:ring-ring/20 dark:bg-background">
          {children}
        </InputGroup>
      </TooltipProvider>
    </form>
  );
}

function AiChatComposerEditor({
  className,
  onKeyDown,
  submitOnEnter = true,
  ...props
}: React.ComponentProps<typeof InputGroupTextarea> & { submitOnEnter?: boolean }) {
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
        "placeholder:text-muted-foreground/70 field-sizing-content max-h-60 min-h-14 overflow-y-auto px-5 pt-4 pb-2 text-base leading-6 md:text-base",
        className,
      )}
      {...props}
    />
  );
}

function AiChatComposerToolbar({ className, ...props }: React.ComponentProps<typeof InputGroupAddon>) {
  return (
    <InputGroupAddon
      align="block-end"
      className={cn(
        "grid w-full cursor-default grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 pt-0 pb-3",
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
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <InputGroupButton
            size="icon-sm"
            aria-label={label}
            className={cn("size-9 rounded-full", className)}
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
  if (busy) {
    return (
      <AiChatComposerAction
        type="button"
        label={stopLabel}
        variant="outline"
        onClick={onStop}
        disabled={!onStop}
        className={className}
      >
        <Square className="size-3 fill-current" aria-hidden="true" />
      </AiChatComposerAction>
    );
  }

  return (
    <AiChatComposerAction type="submit" label={sendLabel} variant="default" disabled={disabled} className={className}>
      <ArrowUp className="size-4.5" aria-hidden="true" />
    </AiChatComposerAction>
  );
}

export {
  AiChatComposer,
  AiChatComposerAction,
  AiChatComposerEditor,
  AiChatComposerSubmit,
  AiChatComposerToolbar,
  AiChatComposerToolbarGroup,
};
