"use client";

import { CircleHelp, LogOut, Palette, User, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import * as React from "react";

import { CreateMenuItems } from "@/components/dashboard/create-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { ClientStatus } from "@/lib/client-status";

type UserData = {
  name: string;
  email: string;
  avatar: string;
};

// ---------------------------------------------------------------------------
// Account menu — bottom of the sidebar
// ---------------------------------------------------------------------------

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

const UserAvatar = ({ user, round = false }: { user: UserData; round?: boolean }) => (
  <Avatar className={cn("size-8", round ? "rounded-full" : "rounded-lg")}>
    <AvatarImage src={user.avatar} alt="" className={round ? "rounded-full" : "rounded-lg"} />
    <AvatarFallback className={cn(round ? "rounded-full" : "rounded-lg", "bg-primary/15 text-xs font-medium text-primary-700 dark:text-primary-300")}>
      {initials(user.name)}
    </AvatarFallback>
  </Avatar>
);

// Last row of the sidebar: avatar and name. The menu also holds the actions
// that have no row of their own: create, invite and help.
const UserMenu = ({
  user,
  onCreate,
}: {
  user: UserData;
  onCreate: (status: ClientStatus) => void;
}) => {
  const t = useTranslations("Nav.user");
  const tTopBar = useTranslations("TopBar");
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/users/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={tTopBar("account", { name: user.name })}
        render={
          <SidebarMenuButton
            size="lg"
            className="h-11 gap-2.5 rounded-lg px-2 data-popup-open:bg-sidebar-accent"
          />
        }
      >
        <UserAvatar user={user} round />
        <span className="min-w-0 truncate font-medium">{user.name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-60 rounded-lg" side="top" align="start" sideOffset={8}>
        <DropdownMenuGroup>
          <DropdownMenuLabel className="p-0 font-normal">
            <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
              <UserAvatar user={user} />
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium text-foreground">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground">{user.email}</span>
              </div>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{tTopBar("create")}</DropdownMenuLabel>
          <CreateMenuItems onCreate={onCreate} />
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/dashboard/team" />}>
          <UserPlus className="size-4" aria-hidden="true" />
          {tTopBar("invite")}
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/docs/getting-started" />}>
          <CircleHelp className="size-4" aria-hidden="true" />
          {tTopBar("help")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/dashboard/settings" />}>
          <User className="size-4" aria-hidden="true" />
          {t("profile")}
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/dashboard/preferences" />}>
          <Palette className="size-4" aria-hidden="true" />
          {t("preferences")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={isLoggingOut} onClick={handleLogout}>
          <LogOut className="size-4" aria-hidden="true" />
          {isLoggingOut ? t("loggingOut") : t("logOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export { UserMenu };
export type { UserData };
