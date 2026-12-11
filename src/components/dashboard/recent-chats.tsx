"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ChatMenu } from "@/components/dashboard/chat-menu";
import { useDashboardHome } from "@/components/dashboard/nav-utils";
import {
  sidebarFadeClassName,
  sidebarHeadingClassName,
  sidebarRowClassName,
} from "@/components/dashboard/sidebar-row";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { listMyChats, type ChatSummary } from "@/lib/ai-chat-actions";
import { AI_CHATS_CHANGED } from "@/lib/ai-chat-events";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Recent AI search chats (dashboard sidebar)
// ---------------------------------------------------------------------------
//
// The signed-in user's own chats (src/lib/ai-chat-actions.ts), newest first.
// Reloads when a chat is saved, renamed or deleted (AI_CHATS_CHANGED). Long
// titles fade out; each row's "…" menu renames or deletes it (chat-menu.tsx).
// Hidden while the sidebar is collapsed to icons.

const VISIBLE_CHATS = 10;

const RecentChats = () => {
  const t = useTranslations("RecentChats");
  const tNav = useTranslations("Nav");
  const router = useRouter();
  const homePath = useDashboardHome();
  const onHome = usePathname() === homePath;
  const activeId = Number(useSearchParams().get("chat")) || null;
  const [chats, setChats] = React.useState<ChatSummary[] | null>(null);
  const [showAll, setShowAll] = React.useState(false);

  React.useEffect(() => {
    let current = true;
    const load = () => {
      // One extra tells whether there is more to show; 0 loads every chat.
      listMyChats(showAll ? 0 : VISIBLE_CHATS + 1)
        .then((next) => {
          if (current) setChats(next);
        })
        .catch(() => {
          if (current) setChats((previous) => previous ?? []);
        });
    };
    load();
    window.addEventListener(AI_CHATS_CHANGED, load);
    return () => {
      current = false;
      window.removeEventListener(AI_CHATS_CHANGED, load);
    };
  }, [showAll]);

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel className={sidebarHeadingClassName}>
        {t("title")}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">
          {(showAll ? chats : chats?.slice(0, VISIBLE_CHATS))?.map((chat) => {
            const isActive = onHome && chat.id === activeId;
            return (
              <SidebarMenuItem key={chat.id}>
                <SidebarMenuButton
                  isActive={isActive}
                  className={cn(sidebarRowClassName, "pr-8")}
                  render={
                    <Link
                      href={`${homePath}?chat=${chat.id}`}
                      aria-current={isActive ? "page" : undefined}
                      title={chat.title}
                    />
                  }
                >
                  <span className={sidebarFadeClassName}>
                    {chat.title}
                  </span>
                </SidebarMenuButton>
                <ChatMenu
                  chat={chat}
                  trigger={
                    <SidebarMenuAction
                      showOnHover
                      className="top-2!"
                      aria-label={t("actions", { title: chat.title })}
                    >
                      <MoreHorizontal aria-hidden="true" />
                    </SidebarMenuAction>
                  }
                  onDeleted={() => {
                    if (isActive) router.push(homePath);
                  }}
                />
              </SidebarMenuItem>
            );
          })}

          {chats && chats.length > VISIBLE_CHATS ? (
            <SidebarMenuItem>
              <SidebarMenuButton
                className={cn(sidebarRowClassName, "text-sidebar-foreground/60")}
                aria-expanded={showAll}
                onClick={() => setShowAll((value) => !value)}
              >
                <span>{showAll ? tNav("showLess") : t("seeAll")}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}

          {chats?.length === 0 && (
            <p className="px-2 py-1.5 text-xs text-sidebar-foreground/60">{t("empty")}</p>
          )}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
};

export { RecentChats };
