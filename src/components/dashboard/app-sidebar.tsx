"use client";

import { ExternalLink, MoreHorizontal, PanelLeft, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import * as React from "react";

import { BarButton } from "@/components/dashboard/bar-button";
import { BrandLink } from "@/components/dashboard/brand-link";
import { HeaderActions } from "@/components/dashboard/header-actions";
import {
  isNavItemActive,
  moreItems,
  type NavItem,
  primaryItems,
  visibleItems,
} from "@/components/dashboard/nav-items";
import { useDashboardHome, useModKey } from "@/components/dashboard/nav-utils";
import { RecentChats } from "@/components/dashboard/recent-chats";
import { SidebarClients, type SidebarClient } from "@/components/dashboard/sidebar-clients";
import { sidebarRowClassName } from "@/components/dashboard/sidebar-row";
import { type UserData, UserMenu } from "@/components/dashboard/user-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import type { ClientStatus } from "@/lib/client-status";

// ---------------------------------------------------------------------------
// Dashboard sidebar
// ---------------------------------------------------------------------------
//
// Top to bottom: logo with notifications, search and close; New session and
// the pages (the rest behind "More"); current clients; the user's AI
// sessions; the account menu. Closed, it shrinks to a strip of icons so
// everything in the header stays reachable. On phones it is a sheet opened
// from MobileBar, which then also holds notifications and search.

const iconClassName = "size-4.5! group-data-[collapsible=icon]:size-4!";

const NavRow = ({ item }: { item: NavItem }) => {
  const label = useTranslations("Nav.items")(item.key);
  const isActive = isNavItemActive(item.href, usePathname());

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={isActive}
        tooltip={label}
        className={sidebarRowClassName}
        render={<Link href={item.href} aria-current={isActive ? "page" : undefined} />}
      >
        <item.icon className={iconClassName} aria-hidden="true" />
        <span>{label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
};

const MoreMenu = ({ items }: { items: NavItem[] }) => {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const { isMobile } = useSidebar();

  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuButton
              isActive={items.some((item) => isNavItemActive(item.href, pathname))}
              className={sidebarRowClassName}
            />
          }
        >
          <MoreHorizontal className={iconClassName} aria-hidden="true" />
          <span>{t("more")}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={isMobile ? "bottom" : "right"}
          align="start"
          className="min-w-52"
        >
          {items.map((item) => {
            const isActive = isNavItemActive(item.href, pathname);
            return (
              <DropdownMenuItem
                key={item.key}
                className={isActive ? "bg-accent font-medium" : undefined}
                render={
                  item.external ? (
                    <a href={item.href} target="_blank" rel="noopener noreferrer" />
                  ) : (
                    <Link href={item.href} aria-current={isActive ? "page" : undefined} />
                  )
                }
              >
                <item.icon className="size-4" aria-hidden="true" />
                {t(`items.${item.key}`)}
                {item.external ? (
                  <>
                    <ExternalLink className="ml-auto size-3.5 opacity-60" aria-hidden="true" />
                    <span className="sr-only">{t("opensInNewTab")}</span>
                  </>
                ) : null}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
};

const AppSidebar = ({
  user,
  isAdmin,
  clients,
  onCreate,
}: {
  user?: UserData;
  isAdmin?: boolean;
  clients: SidebarClient[];
  onCreate: (status: ClientStatus) => void;
}) => {
  const t = useTranslations("Nav");
  const tChats = useTranslations("RecentChats");
  const modKey = useModKey();
  const homePath = useDashboardHome();
  const { isMobile, open, openMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const shortcut = `${modKey}B`;
  const isOpen = isMobile ? openMobile : open;

  // Any link in here (menus included, as React events bubble out of portals)
  // closes the phone's sheet: client-side navigation would leave it open.
  const closeOnNavigate = (event: React.MouseEvent) => {
    if ((event.target as Element).closest("a")) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon">
      <div className="flex min-h-0 flex-1 flex-col" onClick={closeOnNavigate}>
        <SidebarHeader className="flex-row items-center gap-0 px-3 py-3 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1 group-data-[collapsible=icon]:px-2">
          <BrandLink className="mr-auto group-data-[collapsible=icon]:hidden" />
          {isMobile ? null : <HeaderActions />}
          <BarButton
            label={t(isOpen ? "collapseSidebar" : "expandSidebar", { shortcut })}
            aria-expanded={isOpen}
            aria-keyshortcuts={modKey === "⌘" ? "Meta+B" : "Control+B"}
            className="group-data-[collapsible=icon]:order-first"
            onClick={toggleSidebar}
          >
            <PanelLeft aria-hidden="true" />
          </BarButton>
        </SidebarHeader>

        <SidebarContent className="gap-1">
          <SidebarGroup>
            <SidebarMenu className="gap-0.5">
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip={tChats("newChat")}
                  className={sidebarRowClassName}
                  render={<Link href={homePath} />}
                >
                  <Plus className={iconClassName} aria-hidden="true" />
                  <span>{tChats("newChat")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              {visibleItems(primaryItems, isAdmin).map((item) => (
                <NavRow key={item.key} item={item} />
              ))}
              <MoreMenu items={visibleItems(moreItems, isAdmin)} />
            </SidebarMenu>
          </SidebarGroup>
          <SidebarClients clients={clients} />
          {/* Reads ?chat= (useSearchParams). */}
          <React.Suspense>
            <RecentChats />
          </React.Suspense>
        </SidebarContent>

        {user ? (
          <SidebarFooter className="border-t border-sidebar-border">
            <UserMenu
              user={user}
              onCreate={(status) => {
                setOpenMobile(false);
                onCreate(status);
              }}
            />
          </SidebarFooter>
        ) : null}
      </div>
      <SidebarRail />
    </Sidebar>
  );
};

export { AppSidebar };
