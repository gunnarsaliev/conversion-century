"use client";

import { CalendarCheck, FileText, type LucideIcon, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import type { ClientStatus } from "@/lib/client-status";

// ---------------------------------------------------------------------------
// "Create new" entries — account menu
// ---------------------------------------------------------------------------
//
// Consultations, leads and clients are all Clients records, so each opens
// the same create drawer (in the dashboard shell) with its status preselected.
// Offers are created in their own editor at /dashboard/offers/new.

const createClientEntries: { status: ClientStatus; key: string; icon: LucideIcon }[] = [
  { status: "consultation", key: "newConsultation", icon: CalendarCheck },
  { status: "lead", key: "newLead", icon: UserPlus },
  { status: "active", key: "newClient", icon: Users },
];

const NEW_OFFER_HREF = "/dashboard/offers/new";

// The create entries as menu items, for any dropdown menu. Items open the
// drawer from a plain onClick rather than nesting a dialog trigger, which
// Base UI's Menu doesn't support.
const CreateMenuItems = ({ onCreate }: { onCreate: (status: ClientStatus) => void }) => {
  const t = useTranslations("TopBar");

  return (
    <>
      {createClientEntries.map((entry) => (
        <DropdownMenuItem key={entry.status} onClick={() => onCreate(entry.status)}>
          <entry.icon className="size-4" aria-hidden="true" />
          {t(entry.key)}
        </DropdownMenuItem>
      ))}
      <DropdownMenuItem render={<Link href={NEW_OFFER_HREF} />}>
        <FileText className="size-4" aria-hidden="true" />
        {t("newOffer")}
      </DropdownMenuItem>
    </>
  );
};

export { CreateMenuItems };
