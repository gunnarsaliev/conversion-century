"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";

import { BarButton, barButtonClassName } from "@/components/dashboard/bar-button";
import { useOpenCommandMenu } from "@/components/dashboard/command-menu";
import { useModKey } from "@/components/dashboard/nav-utils";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { cn } from "@/lib/utils";

// Notifications and search: in the sidebar header, or in the top bar on
// phones. Render it once at a time, as the bell's panel is shared state.
const HeaderActions = () => {
  const t = useTranslations("TopBar");
  const modKey = useModKey();
  const openCommandMenu = useOpenCommandMenu();

  return (
    <>
      <NotificationBell
        className={cn(
          barButtonClassName,
          "border-transparent bg-transparent shadow-none dark:border-transparent dark:bg-transparent dark:hover:bg-sidebar-accent",
        )}
      />
      <BarButton
        label={t("search")}
        shortcut={`${modKey} K`}
        aria-keyshortcuts={modKey === "⌘" ? "Meta+K" : "Control+K"}
        aria-haspopup="dialog"
        onClick={openCommandMenu}
      >
        <Search aria-hidden="true" />
      </BarButton>
    </>
  );
};

export { HeaderActions };
