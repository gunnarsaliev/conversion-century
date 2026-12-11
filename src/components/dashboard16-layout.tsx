"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { ClientFormDrawer } from "@/components/dashboard/client-form-drawer";
import { CommandMenuProvider } from "@/components/dashboard/command-menu";
import { MobileBar } from "@/components/dashboard/mobile-bar";
import { homeItem, moreItems, primaryItems, visibleItems } from "@/components/dashboard/nav-items";
import { NotificationsProvider } from "@/components/dashboard/notification-bell";
import type { SidebarClient } from "@/components/dashboard/sidebar-clients";
import type { UserData } from "@/components/dashboard/user-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import type { ClientFormOptions } from "@/lib/client-form-schema";
import type { ClientStatus } from "@/lib/client-status";
import type { NotificationFeed } from "@/lib/notifications";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Dashboard shell — full-height sidebar + content (plus a top bar on phones)
// ---------------------------------------------------------------------------

const DashboardLayout = ({
  children,
  className,
  user,
  isAdmin,
  clients = [],
  notifications,
  formOptions,
  defaultSidebarOpen = true,
}: {
  children: React.ReactNode;
  className?: string;
  user?: UserData;
  /** Admins and editors: shows SEO and the link to /admin. */
  isAdmin?: boolean;
  /** Current clients, for the sidebar. */
  clients?: SidebarClient[];
  notifications?: NotificationFeed;
  /** Services and team members for the account menu's create drawer. */
  formOptions?: ClientFormOptions;
  /** Expanded/collapsed state from the `sidebar_state` cookie. */
  defaultSidebarOpen?: boolean;
}) => {
  const t = useTranslations("Nav");
  // Every page the search palette can jump to.
  const searchItems = React.useMemo(
    () => visibleItems([homeItem, ...primaryItems, ...moreItems], isAdmin),
    [isAdmin],
  );

  // The account menu's create drawer. It lives here, outside the sidebar, so
  // it survives the phone's sheet closing. Keyed by status so the form starts
  // fresh with that status.
  const [createStatus, setCreateStatus] = React.useState<ClientStatus>("lead");
  const [createOpen, setCreateOpen] = React.useState(false);
  const openCreate = (status: ClientStatus) => {
    setCreateStatus(status);
    setCreateOpen(true);
  };

  return (
    <NotificationsProvider initialFeed={notifications}>
      <CommandMenuProvider items={searchItems}>
        <SidebarProvider
          defaultOpen={defaultSidebarOpen}
          style={{ "--sidebar-width": "18rem" } as React.CSSProperties}
          className={cn("dashboard-shell flex-col bg-sidebar", className)}
        >
          <a
            href="#dashboard-main"
            className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:text-foreground focus:ring-2 focus:ring-ring"
          >
            {t("skipToContent")}
          </a>
          <MobileBar />
          <div className="flex min-h-0 w-full flex-1">
            <AppSidebar user={user} isAdmin={isAdmin} clients={clients} onCreate={openCreate} />
            <div className="h-[calc(100svh-var(--dashboard-bar))] w-full min-w-0 overflow-hidden bg-white dark:bg-background">
              <ScrollArea className="h-full">
                <div
                  id="dashboard-main"
                  tabIndex={-1}
                  className="space-y-4 p-3 sm:space-y-6 sm:p-4 md:p-6"
                >
                  {children}
                </div>
              </ScrollArea>
            </div>
          </div>
          <ClientFormDrawer
            key={createStatus}
            defaultStatus={createStatus}
            options={formOptions}
            open={createOpen}
            onOpenChange={setCreateOpen}
          />
          <Toaster position="bottom-right" />
        </SidebarProvider>
      </CommandMenuProvider>
    </NotificationsProvider>
  );
};

export { DashboardLayout };
