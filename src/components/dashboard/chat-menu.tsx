"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { deleteChat, renameChat } from "@/lib/ai-chat-actions";
import { notifyChatRenamed, notifyChatsChanged } from "@/lib/ai-chat-events";
import { CHAT_TITLE_MAX_LENGTH } from "@/lib/ai-chat-title";

// ---------------------------------------------------------------------------
// "…" menu of one AI chat: rename, delete
// ---------------------------------------------------------------------------
//
// Used by the sidebar's chat list and the open chat's header. Both refresh
// through the events in src/lib/ai-chat-events.ts.

type ChatMenuProps = {
  chat: { id: number; title: string };
  /** The button that opens the menu, with its own accessible name. */
  trigger: React.ReactElement;
  onDeleted: () => void;
};

const ChatMenu = ({ chat, trigger, onDeleted }: ChatMenuProps) => {
  const t = useTranslations("RecentChats");
  const tCommon = useTranslations("Common");
  const [dialog, setDialog] = React.useState<"rename" | "delete" | null>(null);
  const [title, setTitle] = React.useState(chat.title);
  const [pending, setPending] = React.useState(false);
  const inputId = React.useId();

  // Closes the dialog on success; keeps it open with a message otherwise.
  const run = async (action: () => Promise<void>) => {
    setPending(true);
    try {
      await action();
      setDialog(null);
    } catch {
      toast.error(tCommon("genericError"));
    } finally {
      setPending(false);
    }
  };

  const rename = () =>
    run(async () => {
      const saved = await renameChat(chat.id, title);
      notifyChatRenamed({ id: chat.id, title: saved });
    });

  const remove = () =>
    run(async () => {
      await deleteChat(chat.id);
      toast(t("deleted"));
      onDeleted();
      notifyChatsChanged();
    });

  const onOpenChange = (open: boolean) => {
    if (!open && !pending) setDialog(null);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={trigger} />
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem
            onClick={() => {
              setTitle(chat.title);
              setDialog("rename");
            }}
          >
            <Pencil aria-hidden="true" />
            {t("rename")}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setDialog("delete")}>
            <Trash2 aria-hidden="true" />
            {t("delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={dialog === "rename"} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false}>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (title.trim()) void rename();
            }}
          >
            <DialogHeader>
              <DialogTitle>
                <label htmlFor={inputId}>{t("renameTitle")}</label>
              </DialogTitle>
            </DialogHeader>
            <Input
              id={inputId}
              autoFocus
              maxLength={CHAT_TITLE_MAX_LENGTH}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onFocus={(event) => event.target.select()}
            />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={() => setDialog(null)}>
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={!title.trim()} loading={pending} loadingText={tCommon("saving")}>
                {tCommon("save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "delete"} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{t("deleteTitle")}</DialogTitle>
            <DialogDescription>{t("deleteBody", { title: chat.title })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setDialog(null)}>
              {tCommon("cancel")}
            </Button>
            <Button variant="destructive" loading={pending} onClick={() => void remove()}>
              {t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export { ChatMenu };
