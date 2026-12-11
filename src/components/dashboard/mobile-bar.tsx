"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";

import { BarButton } from "@/components/dashboard/bar-button";
import { BrandLink } from "@/components/dashboard/brand-link";
import { HeaderActions } from "@/components/dashboard/header-actions";
import { useSidebar } from "@/components/ui/sidebar";

// Phones only: the sidebar is a sheet there, so this bar opens it. Its height
// is --dashboard-bar (tailwind.css), which full-height pages subtract.
const MobileBar = () => {
  const t = useTranslations("TopBar");
  const tNav = useTranslations("Nav");
  const { isMobile, openMobile, toggleSidebar } = useSidebar();

  return (
    <header
      aria-label={t("label")}
      className="flex h-(--dashboard-bar) w-full shrink-0 items-center gap-1 border-b border-sidebar-border bg-sidebar px-3 text-sidebar-foreground md:hidden"
    >
      <BarButton label={tNav("openMenu")} aria-expanded={openMobile} onClick={toggleSidebar}>
        <Menu aria-hidden="true" />
      </BarButton>
      <BrandLink className="mr-auto" />
      {isMobile ? <HeaderActions /> : null}
    </header>
  );
};

export { MobileBar };
