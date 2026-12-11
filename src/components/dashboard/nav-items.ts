import {
  CalendarCheck,
  CheckSquare,
  FileText,
  Home,
  Image as ImageIcon,
  ListTodo,
  type LucideIcon,
  Receipt,
  SearchCheck,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  UsersRound,
} from "lucide-react";

import { routing } from "@/i18n/routing";

// ---------------------------------------------------------------------------
// Dashboard pages: the sidebar's nav rows, its "More" menu and the ⌘K palette
// ---------------------------------------------------------------------------

// `key` names the item's label in the dashboard `Nav.items` messages.
type NavItem = {
  key: string;
  icon: LucideIcon;
  href: string;
  /** Only shown to admins and editors. */
  adminOnly?: boolean;
  /** A separate app (Payload's /admin): opens in a new tab. */
  external?: boolean;
};

// Not a sidebar row: "New session" already opens this page.
const homeItem: NavItem = { key: "dashboard", icon: Home, href: "/dashboard" };

// Always visible in the sidebar.
const primaryItems: NavItem[] = [
  { key: "tasks", icon: ListTodo, href: "/dashboard/tasks" },
  { key: "myTasks", icon: CheckSquare, href: "/dashboard/my-tasks" },
  { key: "leads", icon: UserPlus, href: "/dashboard/leads" },
  { key: "offers", icon: FileText, href: "/dashboard/offers" },
];

// Behind the sidebar's "More".
const moreItems: NavItem[] = [
  { key: "consultations", icon: CalendarCheck, href: "/dashboard/consultations" },
  { key: "clients", icon: Users, href: "/dashboard/clients" },
  { key: "seo", icon: SearchCheck, href: "/dashboard/seo", adminOnly: true },
  { key: "pricelist", icon: Receipt, href: "/dashboard/pricelist" },
  { key: "team", icon: UsersRound, href: "/dashboard/team" },
  { key: "media", icon: ImageIcon, href: "/dashboard/media" },
  { key: "admin", icon: ShieldCheck, href: "/admin", adminOnly: true, external: true },
  { key: "settings", icon: Settings, href: "/dashboard/settings" },
];

// The items this role may open: SEO and Admin are for admins and editors.
const visibleItems = (items: NavItem[], isAdmin: boolean | undefined) =>
  items.filter((item) => isAdmin || !item.adminOnly);

// Whether a link matches the current route, sub-pages included
// (/dashboard/leads/42 → Leads).
const isNavItemActive = (href: string, pathname: string) => {
  const localePattern = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);
  const path = pathname.replace(localePattern, "") || "/";
  return path === href || path.startsWith(`${href}/`);
};

export { homeItem, isNavItemActive, moreItems, primaryItems, visibleItems };
export type { NavItem };
