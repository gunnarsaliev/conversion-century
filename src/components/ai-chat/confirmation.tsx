"use client";

import * as React from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Confirmation — adapted from shadcn-admin (ai-elements/confirmation), itself
// from Vercel AI Elements. A card that asks the user to approve an action
// the agent wants to take; the parts show per state.
// ---------------------------------------------------------------------------

type ConfirmationState = "approval-requested" | "approval-responded" | "output-available" | "output-denied";

type ConfirmationApproval = { id: string; approved?: boolean };

const ConfirmationContext = React.createContext<{ approval: ConfirmationApproval; state: ConfirmationState } | null>(
  null,
);

function useConfirmation() {
  const context = React.useContext(ConfirmationContext);
  if (!context) throw new Error("Confirmation components must be used within Confirmation");
  return context;
}

function Confirmation({
  approval,
  state,
  className,
  ...props
}: React.ComponentProps<typeof Alert> & { approval: ConfirmationApproval; state: ConfirmationState }) {
  const value = React.useMemo(() => ({ approval, state }), [approval, state]);
  return (
    <ConfirmationContext.Provider value={value}>
      <Alert className={cn("flex flex-col gap-3 rounded-xl p-3.5", className)} {...props} />
    </ConfirmationContext.Provider>
  );
}

function ConfirmationTitle({ className, ...props }: React.ComponentProps<typeof AlertDescription>) {
  return <AlertDescription className={cn("text-foreground font-medium", className)} {...props} />;
}

function ConfirmationRequest({ children }: { children?: React.ReactNode }) {
  const { state } = useConfirmation();
  return state === "approval-requested" ? children : null;
}

function ConfirmationAccepted({ children }: { children?: React.ReactNode }) {
  const { approval, state } = useConfirmation();
  const visible = approval.approved === true && (state === "approval-responded" || state === "output-available");
  return visible ? children : null;
}

function ConfirmationRejected({ children }: { children?: React.ReactNode }) {
  const { approval, state } = useConfirmation();
  const visible = approval.approved === false && (state === "approval-responded" || state === "output-denied");
  return visible ? children : null;
}

function ConfirmationActions({ className, ...props }: React.ComponentPropsWithoutRef<"div">) {
  const { state } = useConfirmation();
  if (state !== "approval-requested") return null;
  return <div className={cn("flex flex-wrap items-center justify-end gap-2 sm:self-end", className)} {...props} />;
}

function ConfirmationAction({ className, ...props }: React.ComponentProps<typeof Button>) {
  return <Button type="button" size="sm" className={cn("h-8 px-3 text-xs", className)} {...props} />;
}

export {
  Confirmation,
  ConfirmationAccepted,
  ConfirmationAction,
  ConfirmationActions,
  ConfirmationRejected,
  ConfirmationRequest,
  ConfirmationTitle,
};
export type { ConfirmationApproval, ConfirmationState };
