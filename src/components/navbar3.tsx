"use client";

import { AnimatePresence, LazyMotion, m } from "motion/react";
import {
  ArrowRight,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Compass,
  FileSearch,
  FileText,
  Globe2,
  GraduationCap,
  Handshake,
  HeartPulse,
  Landmark,
  Link2,
  // ListChecks, // used by the commented-out Checklists link below
  Map,
  MapPin,
  Menu,
  MessageSquareQuote,
  Newspaper,
  PenTool,
  Rocket,
  Search,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { cn } from "cn";

import { getPathname, Link } from "@/i18n/navigation";
import {
  Logo,
  LogoImageDesktop,
  LogoImageMobile,
} from "@/components/shadcnblocks/logo";
import { Button } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { CmsImage } from "@/components/cms-image";
import { MENU_DOCS } from "@/lib/menu-docs";
import type { MenuDoc, MenuDocs } from "@/utilities/findByLocalizedSlug";

const loadMotionFeatures = () =>
  import("@/lib/motion-features").then((mod) => mod.default);

// Services, solutions and industries link by CMS document id: their link
// and name come from the CMS at render time (`menuDocs`), so edits there show
// up here, and drafts and untranslated docs are left out. Keys pick the icon
// and, for services, the mobile-menu description in the `Navbar` messages
// (`services.descriptions.<key>`). Other menu text lives in the `Navbar`
// messages: `<group>.items.<key>`.
const SERVICE_ICONS = {
  ongoingSeoManagement: TrendingUp,
  aiSearchOptimization: Bot,
  seoAudit: FileSearch,
  internationalSeo: Globe2,
  localSeo: MapPin,
  technicalSeo: Wrench,
  contentStrategy: PenTool,
  linkBuilding: Link2,
  organicSearchTraining: GraduationCap,
} satisfies Record<(typeof MENU_DOCS.services)[number]["key"], LucideIcon>;

const SOLUTION_ICONS = {
  growOrganicRevenue: TrendingUp,
  enterNewMarkets: Compass,
  recoverLostTraffic: TrendingDown,
  migrateWithoutLosingSeo: Map,
  improveVisibilityInAi: Bot,
  outsourcedSeoDepartment: Users,
  reduceAdDependence: Rocket,
  launchSeoReadyWebsite: Search,
} satisfies Record<(typeof MENU_DOCS.solutions)[number]["key"], LucideIcon>;

const INDUSTRY_ICONS = {
  b2b: Handshake,
  ecommerce: ShoppingCart,
  professionalServices: Briefcase,
  financialSector: Landmark,
  realEstate: Building2,
  healthcare: HeartPulse,
} satisfies Record<(typeof MENU_DOCS.industries)[number]["key"], LucideIcon>;

const platformFeatures = MENU_DOCS.services.map((doc) => ({
  ...doc,
  icon: SERVICE_ICONS[doc.key],
}));
const solutions = MENU_DOCS.solutions.map((doc) => ({
  ...doc,
  icon: SOLUTION_ICONS[doc.key],
}));
const industries = MENU_DOCS.industries.map((doc) => ({
  ...doc,
  icon: INDUSTRY_ICONS[doc.key],
}));

const documentationLinks = [
  { key: "clients", href: "/clients", icon: Users },
  { key: "caseStudies", href: "/case-studies", icon: ClipboardList },
  { key: "reviews", href: "/reviews", icon: MessageSquareQuote },
] as const;

const aboutLinks = [
  { key: "ourStory", href: "/about", icon: FileText },
  { key: "career", href: "/open-positions", icon: CalendarClock },
] as const;

const resourceLinks = [
  { key: "blog", href: "/blog", icon: Newspaper },
  { key: "faqs", href: "/faqs", icon: CircleHelp },
  // { key: "checklists", href: "/docs/getting-started", icon: ListChecks },
  { key: "eventsAndMedia", href: "/events-and-media", icon: Calendar },
] as const;

const defaultBlogPosts = [
  {
    title: "Designing dashboards teams actually use",
    href: "#",
    image: "https://images.unsplash.com/photo-1534082753658-1dcb40af5719",
    alt: "Architectural interior with natural light",
  },
  {
    title: "Why workflow automation starts with clarity",
    href: "#",
    image: "https://images.unsplash.com/photo-1534082753658-1dcb40af5719",
    alt: "Modern workspace with laptop and notes",
  },
];

interface NavbarBlogPost {
  title: string;
  href: string;
  image: string;
  alt: string;
}

interface Navbar3Props {
  blogPosts?: NavbarBlogPost[];
  // Per collection, doc id → its href and name in the current locale. Docs
  // missing here (drafts, untranslated) are hidden.
  menuDocs?: MenuDocs;
  // English href → href with the slug it has in the current locale.
  localizedHrefs?: Record<string, string>;
  className?: string;
}

const mobileMenuTransition = {
  duration: 0.22,
  ease: [0.32, 0.72, 0, 1] as const,
};

const mobilePanelVariants = {
  initial: (direction: number) => ({
    x: direction === 0 ? 0 : direction > 0 ? "100%" : "-100%",
  }),
  animate: {
    x: 0,
  },
  exit: (direction: number) => ({
    x: direction === 0 ? 0 : direction > 0 ? "-100%" : "100%",
  }),
};

const mobileMenuShellClassName =
  // Covers the whole viewport; the logo/close row (z-110) stays on top, so
  // the content starts below it.
  "fixed inset-0 z-100 flex h-dvh w-screen flex-col overflow-hidden bg-popover pt-[72px] text-popover-foreground lg:hidden";

const mobileMenuPanelClassName =
  "absolute inset-0 flex h-full w-full flex-col overflow-x-hidden overflow-y-auto overscroll-y-contain bg-popover will-change-transform";

const Navbar3 = ({
  blogPosts: blogPostsProp,
  menuDocs = { services: {}, solutions: {}, industries: {} },
  localizedHrefs = {},
  className,
}: Navbar3Props) => {
  const blogPosts = blogPostsProp ?? defaultBlogPosts;
  // Menu items with a published, translated doc, with its href and name.
  const shown = <T extends { id: number }>(
    items: readonly T[],
    docs: Record<number, MenuDoc>,
  ) =>
    items.flatMap((item) => {
      const doc = docs[item.id];
      return doc ? [{ ...item, ...doc }] : [];
    });
  const shownFeatures = shown(platformFeatures, menuDocs.services);
  const shownSolutions = shown(solutions, menuDocs.solutions);
  const shownIndustries = shown(industries, menuDocs.industries);
  const t = useTranslations("Navbar");
  const locale = useLocale();
  // NavigationMenuLink and the mobile menu render plain <a>s, so add the
  // locale prefix (e.g. /bg) that next-intl's <Link> would.
  const localize = (href: string) =>
    href.startsWith("/")
      ? getPathname({ href: localizedHrefs[href] ?? href, locale })
      : href;
  const [open, setOpen] = useState(false);
  const [submenu, setSubmenu] = useState<
    | "services"
    | "solutions"
    | "industries"
    | "proof"
    | "about"
    | "insights"
    | null
  >(null);
  const [menuDirection, setMenuDirection] = useState(0);
  // Desktop dropdown last opened. Only updated on open, so a closing sheet
  // keeps its alignment instead of jumping while it animates out.
  const [activeMenu, setActiveMenu] = useState<unknown>(null);

  const openSubmenu = (
    nextSubmenu:
      | "services"
      | "solutions"
      | "industries"
      | "proof"
      | "about"
      | "insights",
  ) => {
    setMenuDirection(1);
    setSubmenu(nextSubmenu);
  };

  const closeSubmenu = () => {
    setMenuDirection(-1);
    setSubmenu(null);
  };

  const toggleMobileMenu = () => {
    if (open) {
      setMenuDirection(0);
      setOpen(false);
      setSubmenu(null);
      return;
    }

    setMenuDirection(0);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const body = document.body;
    const docEl = document.documentElement;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlOverflow = docEl.style.overflow;
    body.style.overflow = "hidden";
    docEl.style.overflow = "hidden";
    return () => {
      body.style.overflow = prevBodyOverflow;
      docEl.style.overflow = prevHtmlOverflow;
    };
  }, [open]);

  return (
    <section
      className={cn(
        "sticky top-0 z-100 w-full self-start bg-white py-4 dark:bg-background",
        className,
      )}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <NavigationMenu
          // Insights is the rightmost item, so its wide sheet opens to the left.
          align={activeMenu === "insights" ? "end" : "start"}
          onValueChange={(value) => {
            if (value != null) setActiveMenu(value);
          }}
          className="min-w-full items-start [&>div:last-child]:left-1/2 [&>div:last-child]:-translate-x-1/2">
          <div className="relative z-110 flex w-full items-center justify-between gap-12">
            {/* Logo */}
            <div>
              <Logo url="/" className="dark:max-h-none dark:rounded-md dark:bg-white dark:px-2 dark:py-1">
                <LogoImageDesktop
                  src="https://media.cc-hub.online/conversion-century-logo.svg"
                  className="h-7"
                  alt="Conversion Century"
                />
                <LogoImageMobile
                  src="https://media.cc-hub.online/conversion-century-logo.svg"
                  className="h-7"
                  alt="Conversion Century"
                />
              </Logo>
            </div>

            <NavigationMenuList className="hidden lg:flex">
              <NavigationMenuItem>
                <NavigationMenuTrigger>{t("services.label")}</NavigationMenuTrigger>
                {/* Same compact layout as Solutions: icon + title rows. */}
                <NavigationMenuContent className="min-w-[500px] p-5">
                  <div className="grid grid-cols-2 gap-1">
                    {shownFeatures.map((feature, index) => (
                      <NavigationMenuLink
                        key={feature.key}
                        href={localize(feature.href)}
                        className="group flex flex-row items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/30 focus:bg-muted/30 dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                      >
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted p-1.5 transition-colors group-hover:bg-muted/80 dark:group-hover:bg-foreground/15">
                          <feature.icon className="size-3.5 text-foreground" />
                        </div>
                        <div className="text-sm font-medium text-foreground">
                          {feature.name}
                        </div>
                      </NavigationMenuLink>
                    ))}
                  </div>
                  <NavigationMenuLink
                    href={localize("/services")}
                    className="mt-3 flex w-fit flex-row items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/30 focus:bg-muted/30 dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                  >
                    {t("services.viewAll")}
                    <ArrowRight className="size-3.5" />
                  </NavigationMenuLink>
                </NavigationMenuContent>
              </NavigationMenuItem>
              <NavigationMenuItem>
                <NavigationMenuTrigger>{t("solutions.label")}</NavigationMenuTrigger>
                <NavigationMenuContent className="min-w-[500px] p-5">
                  <div className="grid grid-cols-2 gap-1">
                    {shownSolutions.map((solution, index) => (
                      <NavigationMenuLink
                        key={index}
                        href={localize(solution.href)}
                        className="group flex flex-row items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/30 focus:bg-muted/30 dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                      >
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted p-1.5 transition-colors group-hover:bg-muted/80 dark:group-hover:bg-foreground/15">
                          <solution.icon className="size-3.5 text-foreground" />
                        </div>
                        <div className="text-sm font-medium text-foreground">
                          {solution.name}
                        </div>
                      </NavigationMenuLink>
                    ))}
                  </div>
                  <NavigationMenuLink
                    href={localize("/solutions")}
                    className="mt-3 flex w-fit flex-row items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/30 focus:bg-muted/30 dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                  >
                    {t("solutions.viewAll")}
                    <ArrowRight className="size-3.5" />
                  </NavigationMenuLink>
                </NavigationMenuContent>
              </NavigationMenuItem>
              <NavigationMenuItem>
                <NavigationMenuTrigger>{t("industries.label")}</NavigationMenuTrigger>
                <NavigationMenuContent className="min-w-[500px] p-5">
                  <div className="grid grid-cols-2 gap-1">
                    {shownIndustries.map((industry, index) => (
                      <NavigationMenuLink
                        key={index}
                        href={localize(industry.href)}
                        className="group flex flex-row items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/30 focus:bg-muted/30 dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                      >
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted p-1.5 transition-colors group-hover:bg-muted/80 dark:group-hover:bg-foreground/15">
                          <industry.icon className="size-3.5 text-foreground" />
                        </div>
                        <div className="text-sm font-medium text-foreground">
                          {industry.name}
                        </div>
                      </NavigationMenuLink>
                    ))}
                  </div>
                  <NavigationMenuLink
                    href={localize("/industries")}
                    className="mt-3 flex w-fit flex-row items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/30 focus:bg-muted/30 dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                  >
                    {t("industries.viewAll")}
                    <ArrowRight className="size-3.5" />
                  </NavigationMenuLink>
                </NavigationMenuContent>
              </NavigationMenuItem>
              <NavigationMenuItem>
                <NavigationMenuTrigger>{t("proof.label")}</NavigationMenuTrigger>
                <NavigationMenuContent className="w-max p-5">
                  <div className="w-56">
                    <div className="space-y-1">
                      {documentationLinks.map((documentationLink, index) => (
                        <NavigationMenuLink
                          key={index}
                          href={localize(documentationLink.href)}
                          className="group flex flex-row items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/30 focus:bg-muted/30 focus:text-accent-foreground dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                        >
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted p-1.5 transition-colors group-hover:bg-muted/80 dark:group-hover:bg-foreground/15">
                            <documentationLink.icon className="size-3.5 text-foreground" />
                          </span>
                          <div className="text-sm font-medium text-foreground">
                            {t(`proof.items.${documentationLink.key}`)}
                          </div>
                        </NavigationMenuLink>
                      ))}
                    </div>
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>
              <NavigationMenuItem>
                <NavigationMenuTrigger>{t("about.label")}</NavigationMenuTrigger>
                <NavigationMenuContent className="w-max p-5">
                  <div className="w-56">
                    <div className="space-y-1">
                      {aboutLinks.map((aboutLink, index) => (
                        <NavigationMenuLink
                          key={index}
                          href={localize(aboutLink.href)}
                          className="group flex flex-row items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/30 focus:bg-muted/30 focus:text-accent-foreground dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                        >
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted p-1.5 transition-colors group-hover:bg-muted/80 dark:group-hover:bg-foreground/15">
                            <aboutLink.icon className="size-3.5 text-foreground" />
                          </span>
                          <div className="text-sm font-medium text-foreground">
                            {t(`about.items.${aboutLink.key}`)}
                          </div>
                        </NavigationMenuLink>
                      ))}
                    </div>
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>
              <NavigationMenuItem value="insights">
                <NavigationMenuTrigger>{t("insights.label")}</NavigationMenuTrigger>
                <NavigationMenuContent className="w-max p-5">
                  <div className="flex gap-5">
                    <div className="w-96 shrink-0">
                      <div className="grid grid-cols-2 gap-3">
                        {blogPosts.map((post, index) => (
                          <a
                            key={index}
                            href={localize(post.href)}
                            className="flex h-full flex-col overflow-clip rounded-lg border border-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1"
                          >
                            <div className="aspect-square w-full overflow-hidden border-b border-muted">
                              <CmsImage
                                src={post.image}
                                alt={post.alt}
                                sizes="240px"
                                wrapperClassName="h-full w-full"
                              />
                            </div>
                            <div className="p-3">
                              <div className="line-clamp-2 text-sm font-medium text-foreground">
                                {post.title}
                              </div>
                            </div>
                          </a>
                        ))}
                      </div>
                    </div>
                    <div className="w-56 shrink-0">
                      <div className="space-y-1">
                        {resourceLinks.map((resourceLink, index) => (
                          <NavigationMenuLink
                            key={index}
                            href={localize(resourceLink.href)}
                            className="group flex flex-row items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/30 focus:bg-muted/30 focus:text-accent-foreground dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                          >
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted p-1.5 transition-colors group-hover:bg-muted/80 dark:group-hover:bg-foreground/15">
                              <resourceLink.icon className="size-3.5 text-foreground" />
                            </span>
                            <div className="text-sm font-medium text-foreground">
                              {t(`insights.items.${resourceLink.key}`)}
                            </div>
                          </NavigationMenuLink>
                        ))}
                      </div>
                    </div>
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>
            </NavigationMenuList>

            <div className="hidden items-center lg:flex">
              {/* One <a> styled as a button: a <button> inside an <a> is invalid HTML. */}
              <Button
                variant="default"
                size="lg"
                className="px-6 py-6 cursor-pointer bg-warning hover:bg-warning/85"
                data-cta="book_a_consultation"
                data-cta-location="navbar"
                render={<Link href="/book-a-consultation" />}
                nativeButton={false}
              >
                {t("cta")}
              </Button>
            </div>

            <div className="flex items-center gap-4 lg:hidden">
              <Button
                variant="outline"
                size="icon"
                aria-label={t("mainMenu")}
                onClick={toggleMobileMenu}
              >
                {!open && <Menu className="size-4" />}
                {open && <X className="size-4" />}
              </Button>
            </div>
          </div>

          {/* Mobile Menu. LazyMotion + m: the animation features load
              async instead of shipping in every page's initial JS. */}
          <LazyMotion features={loadMotionFeatures} strict>
            <AnimatePresence>
              {open && (
                <m.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  className={mobileMenuShellClassName}
                >
                  <div className="shrink-0 border-t border-border" />
                  {submenu && (
                    <div className="relative z-10 shrink-0 border-b border-border bg-popover px-4 py-3">
                      <Button variant="outline" onClick={closeSubmenu}>
                        <ChevronLeft />
                        {t("back")}
                      </Button>
                    </div>
                  )}
                  <div className="relative min-h-0 flex-1">
                    <AnimatePresence
                      mode="sync"
                      custom={menuDirection}
                      initial={false}
                    >
                      <m.div
                        key={submenu ?? "root"}
                        custom={menuDirection}
                        variants={mobilePanelVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        transition={mobileMenuTransition}
                        className={mobileMenuPanelClassName}
                      >
                        {!submenu && (
                          <>
                            <div>
                              {(
                                [
                                  "services",
                                  "solutions",
                                  "industries",
                                  "proof",
                                  "about",
                                  "insights",
                                ] as const
                              ).map((key) => (
                                <button
                                  key={key}
                                  type="button"
                                  className="flex w-full items-center border-b border-border px-8 py-7 text-left transition-colors hover:bg-muted/30 dark:hover:bg-foreground/10"
                                  onClick={() => openSubmenu(key)}
                                >
                                  <span className="flex-1">{t(`${key}.label`)}</span>
                                  <span className="shrink-0">
                                    <ChevronRight className="size-4" />
                                  </span>
                                </button>
                              ))}
                            </div>
                            <div className="mx-8 mt-auto flex flex-col gap-4 py-12">
                              <Button
                                className="relative w-full"
                                size="lg"
                                data-cta="book_a_consultation"
                                data-cta-location="navbar_mobile"
                                render={<Link href="/book-a-consultation" />}
                                nativeButton={false}
                              >
                                {t("cta")}
                              </Button>
                            </div>
                          </>
                        )}

                        {submenu === "services" && (
                          <>
                            <div className="px-8 pt-8 pb-3.5 text-xs font-semibold tracking-wide text-foreground uppercase">
                              {t("services.label")}
                            </div>
                            <div className="mb-4 px-8 text-sm font-normal text-muted-foreground">
                              {t("services.intro")}
                            </div>
                            <div className="border-t border-border pb-16">
                              {shownFeatures.map((feature, index) => (
                                <a
                                  key={index}
                                  href={localize(feature.href)}
                                  className="group flex w-full items-start gap-x-4 border-b border-border px-8 py-7 text-left transition-colors hover:bg-muted/30 dark:hover:bg-foreground/10"
                                >
                                  <div className="shrink-0">
                                    <feature.icon className="size-6" />
                                  </div>
                                  <div>
                                    <div className="mb-1.5 text-base">
                                      {feature.name}
                                    </div>
                                    <div className="text-sm font-normal text-muted-foreground">
                                      {t(`services.descriptions.${feature.key}`)}
                                    </div>
                                  </div>
                                </a>
                              ))}
                            </div>
                          </>
                        )}

                        {submenu === "solutions" && (
                          <>
                            <div className="px-8 pt-8 pb-3.5 text-xs font-semibold tracking-wide text-foreground uppercase">
                              {t("solutions.label")}
                            </div>
                            <div className="mb-4 px-8 text-sm font-normal text-muted-foreground">
                              {t("solutions.intro")}
                            </div>
                            <div>
                              {shownSolutions.map((solution, index) => (
                                <a
                                  key={index}
                                  href={localize(solution.href)}
                                  className="group flex w-full items-start gap-x-4 border-t border-border px-8 py-7 text-left transition-colors hover:bg-muted/30 dark:hover:bg-foreground/10"
                                >
                                  <div className="shrink-0">
                                    <solution.icon className="size-6" />
                                  </div>
                                  <div className="text-base">
                                    {solution.name}
                                  </div>
                                </a>
                              ))}
                              <Link
                                href="/solutions"
                                className="flex w-full items-center gap-x-2 border-t border-border px-8 py-7 text-base font-medium transition-colors hover:bg-muted/30 dark:hover:bg-foreground/10"
                              >
                                {t("solutions.viewAll")}
                                <ArrowRight className="size-4" />
                              </Link>
                            </div>
                          </>
                        )}

                        {submenu === "industries" && (
                          <>
                            <div className="px-8 pt-8 pb-3.5 text-xs font-semibold tracking-wide text-foreground uppercase">
                              {t("industries.label")}
                            </div>
                            <div className="mb-4 px-8 text-sm font-normal text-muted-foreground">
                              {t("industries.intro")}
                            </div>
                            <div>
                              {shownIndustries.map((industry, index) => (
                                <a
                                  key={index}
                                  href={localize(industry.href)}
                                  className="group flex w-full items-start gap-x-4 border-t border-border px-8 py-7 text-left transition-colors hover:bg-muted/30 dark:hover:bg-foreground/10"
                                >
                                  <div className="shrink-0">
                                    <industry.icon className="size-6" />
                                  </div>
                                  <div className="text-base">
                                    {industry.name}
                                  </div>
                                </a>
                              ))}
                              <Link
                                href="/industries"
                                className="flex w-full items-center gap-x-2 border-t border-border px-8 py-7 text-base font-medium transition-colors hover:bg-muted/30 dark:hover:bg-foreground/10"
                              >
                                {t("industries.viewAll")}
                                <ArrowRight className="size-4" />
                              </Link>
                            </div>
                          </>
                        )}

                        {submenu === "proof" && (
                          <>
                            <div className="px-8 pt-8 pb-3.5 text-xs font-semibold tracking-wide text-foreground uppercase">
                              {t("proof.label")}
                            </div>
                            <div className="mb-4 px-8 text-sm font-normal text-muted-foreground">
                              {t("proof.intro")}
                            </div>
                            <div className="space-y-1 px-8 pb-16">
                              {documentationLinks.map(
                                (documentationLink, index) => (
                                  <a
                                    key={index}
                                    href={localize(documentationLink.href)}
                                    className="group flex flex-row items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-muted/30 focus:bg-muted/30 dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                                  >
                                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted p-1.5">
                                      <documentationLink.icon className="size-3.5 text-foreground" />
                                    </span>
                                    <div className="text-sm font-medium">
                                      {t(`proof.items.${documentationLink.key}`)}
                                    </div>
                                  </a>
                                ),
                              )}
                            </div>
                          </>
                        )}

                        {submenu === "about" && (
                          <>
                            <div className="px-8 pt-8 pb-3.5 text-xs font-semibold tracking-wide text-foreground uppercase">
                              {t("about.label")}
                            </div>
                            <div className="mb-4 px-8 text-sm font-normal text-muted-foreground">
                              {t("about.intro")}
                            </div>
                            <div className="space-y-1 px-8 pb-16">
                              {aboutLinks.map((aboutLink, index) => (
                                <a
                                  key={index}
                                  href={localize(aboutLink.href)}
                                  className="group flex flex-row items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-muted/30 focus:bg-muted/30 dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                                >
                                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted p-1.5">
                                    <aboutLink.icon className="size-3.5 text-foreground" />
                                  </span>
                                  <div className="text-sm font-medium">
                                    {t(`about.items.${aboutLink.key}`)}
                                  </div>
                                </a>
                              ))}
                            </div>
                          </>
                        )}

                        {submenu === "insights" && (
                          <>
                            <div className="px-8 pt-8 pb-3.5 text-xs font-semibold tracking-wide text-foreground uppercase">
                              {t("blog.label")}
                            </div>
                            <div className="mb-4 px-8 text-sm font-normal text-muted-foreground">
                              {t("blog.intro")}
                            </div>
                            <div className="space-y-4 px-8 pb-8">
                              {blogPosts.map((post, index) => (
                                <a
                                  key={index}
                                  href={localize(post.href)}
                                  className="block overflow-clip rounded-lg border border-border outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1"
                                >
                                  <div className="aspect-square w-full overflow-hidden border-b border-border">
                                    <CmsImage
                                      src={post.image}
                                      alt={post.alt}
                                      sizes="(min-width: 640px) 50vw, 100vw"
                                      wrapperClassName="h-full w-full"
                                    />
                                  </div>
                                  <div className="p-4">
                                    <div className="text-base font-medium text-foreground">
                                      {post.title}
                                    </div>
                                  </div>
                                </a>
                              ))}
                            </div>
                            <div className="px-8 py-3.5 text-xs font-semibold tracking-wide text-foreground uppercase">
                              {t("insights.label")}
                            </div>
                            <div className="mb-4 px-8 text-sm font-normal text-muted-foreground">
                              {t("insights.intro")}
                            </div>
                            <div className="space-y-1 px-8 pb-16">
                              {resourceLinks.map((resourceLink, index) => (
                                <a
                                  key={index}
                                  href={localize(resourceLink.href)}
                                  className="group flex flex-row items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-muted/30 focus:bg-muted/30 dark:hover:bg-foreground/10 dark:focus:bg-foreground/10"
                                >
                                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted p-1.5">
                                    <resourceLink.icon className="size-3.5 text-foreground" />
                                  </span>
                                  <div className="text-sm font-medium">
                                    {t(`insights.items.${resourceLink.key}`)}
                                  </div>
                                </a>
                              ))}
                            </div>
                          </>
                        )}
                      </m.div>
                    </AnimatePresence>
                  </div>
                </m.div>
              )}
            </AnimatePresence>
          </LazyMotion>
        </NavigationMenu>
      </div>
    </section>
  );
};

export { Navbar3 };
