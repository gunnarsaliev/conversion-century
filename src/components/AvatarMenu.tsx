"use client";

import { useLocale } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useSwitchLocale } from "@/i18n/use-switch-locale";
import { Menu } from "@base-ui/react/menu";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { Media, User } from "../../payload-types";

const otherLocale: Record<string, "en" | "bg"> = {
  bg: "en",
  en: "bg",
};

const itemClassName = cn(
  "cursor-pointer px-3 py-1.5 text-sm text-slate-700 outline-none select-none",
  "data-[highlighted]:bg-slate-100 dark:text-slate-200 dark:data-[highlighted]:bg-slate-700",
);

const popupClassName = cn(
  "z-[60] min-w-32 rounded-lg border border-slate-200 bg-white py-1 shadow-lg outline-none",
  "dark:border-slate-700 dark:bg-slate-800",
);

export function AvatarMenu({ user }: { user?: User | null }) {
  const router = useRouter();
  const switchLocale = useSwitchLocale();
  const locale = useLocale();

  const profileImage =
    user?.profileImage && typeof user.profileImage === "object"
      ? (user.profileImage as Media)
      : null;
  const initial = user?.email?.[0]?.toUpperCase() ?? "U";

  const nextLocale = otherLocale[locale] ?? "en";

  const handleLogout = async () => {
    try {
      await fetch("/api/users/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (err) {
      console.error(err);
    } finally {
      router.push("/");
      router.refresh();
    }
  };

  return (
    <Menu.Root>
      <Menu.Trigger
        className="group rounded-full outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        aria-label="Account menu"
      >
        <Avatar className="rounded-lg">
          {profileImage?.url && (
            <AvatarImage alt={profileImage.alt ?? ""} src={profileImage.url} />
          )}
          <AvatarFallback className="rounded-lg">{initial}</AvatarFallback>
        </Avatar>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="end" sideOffset={8} className="z-[60]">
          <Menu.Popup className={popupClassName}>
            <Menu.Item
              className={cn(itemClassName, "flex items-center justify-between")}
              onClick={() => switchLocale(nextLocale)}
            >
              Language
              <span className="ml-3 text-xs text-slate-400 dark:text-slate-500">
                {locale.toUpperCase()}
              </span>
            </Menu.Item>

            <Menu.Separator className="my-1 h-px bg-slate-200 dark:bg-slate-700" />

            <Menu.Item className={itemClassName} onClick={handleLogout}>
              Log out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
