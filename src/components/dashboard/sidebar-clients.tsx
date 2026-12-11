"use client";

import { Building2, MoreHorizontal } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import * as React from "react";

import { isNavItemActive } from "@/components/dashboard/nav-items";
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
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

// Current (active) clients, most recently updated first. Loaded by the
// dashboard layout, so changes made in the dashboard show up here too.
type SidebarClient = { id: number; name: string; logoUrl: string | null };

const VISIBLE_CLIENTS = 5;

const SidebarClients = ({ clients }: { clients: SidebarClient[] }) => {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const [showAll, setShowAll] = React.useState(false);

  if (clients.length === 0) return null;

  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel className={sidebarHeadingClassName}>{t("items.clients")}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">
          {(showAll ? clients : clients.slice(0, VISIBLE_CLIENTS)).map((client) => {
            const href = `/dashboard/clients/${client.id}`;
            const isActive = isNavItemActive(href, pathname);
            return (
              <SidebarMenuItem key={client.id}>
                <SidebarMenuButton
                  isActive={isActive}
                  className={sidebarRowClassName}
                  render={
                    <Link
                      href={href}
                      aria-current={isActive ? "page" : undefined}
                      title={client.name}
                    />
                  }
                >
                  {client.logoUrl ? (
                    <Image
                      src={client.logoUrl}
                      alt=""
                      width={18}
                      height={18}
                      className="size-4.5 shrink-0 rounded-sm object-contain"
                    />
                  ) : (
                    <Building2 className="size-4.5!" aria-hidden="true" />
                  )}
                  <span className={sidebarFadeClassName}>{client.name}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
          {clients.length > VISIBLE_CLIENTS ? (
            <SidebarMenuItem>
              <SidebarMenuButton
                className={cn(sidebarRowClassName, "text-sidebar-foreground/60")}
                aria-expanded={showAll}
                onClick={() => setShowAll((value) => !value)}
              >
                <MoreHorizontal className="size-4.5!" aria-hidden="true" />
                <span>{showAll ? t("showLess") : t("showMore")}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
};

export { SidebarClients };
export type { SidebarClient };
