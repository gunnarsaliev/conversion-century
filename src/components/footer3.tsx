import { FaFacebookF, FaInstagram, FaLinkedin } from "react-icons/fa";
import { EXTERNAL_LINK_REL } from "@/lib/external-link";
import { CookieSettingsButton } from "@/components/analytics/cookie-settings-button";
import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { cn } from "cn";

import { Link } from "@/i18n/navigation";
import { Logo, LogoImage } from "@/components/shadcnblocks/logo";
import { NewsletterForm } from "@/components/newsletter-form";
import { FooterLanguageSwitcher } from "@/components/footer-language-switcher";
import { PartnerBadges } from "@/components/partner-badges";
import { ContactDetails } from "@/components/contact-details";
import { SeoCta } from "./cta-seo";
import { MENU_DOCS } from "@/lib/menu-docs";
import type { MenuDocs } from "@/utilities/findByLocalizedSlug";

// Services, solutions and industries list the CMS docs in MENU_DOCS, with
// the link and name each has in the current locale (`menuDocs`); drafts and
// untranslated docs are left out. Other link text lives in the `Footer`
// messages, keyed by section and link.
const docSections = ["services", "solutions", "industries"] as const;

const sections = [
  {
    key: "proof",
    links: [
      { key: "clients", href: "/clients" },
      { key: "caseStudies", href: "/case-studies" },
      { key: "reviews", href: "/reviews" },
    ],
  },
  {
    key: "about",
    links: [
      { key: "ourStory", href: "/about" },
      { key: "career", href: "/open-positions" },
    ],
  },
  {
    key: "insights",
    links: [
      { key: "blog", href: "/blog" },
      { key: "eventsAndMedia", href: "/events-and-media" },
    ],
  },
] as const;

interface Footer3Props {
  logo?: {
    url: string;
    src: string;
    alt: string;
    title: string;
  };
  // Per collection, doc id → its href and name in the current locale.
  menuDocs?: MenuDocs;
  // Passed in rather than read here: the footer is part of the prerendered
  // shell, which can't read the clock (see the site layout).
  year: number;
  className?: string;
}
const Footer3 = ({
  logo = {
    url: "/",
    src: "https://media.cc-hub.online/conversion-century-logo.svg",
    alt: "Conversion Century",
    title: "Conversion Century",
  },
  menuDocs = { services: {}, solutions: {}, industries: {} },
  year,
  className,
}: Footer3Props) => {
  const t = useTranslations("Footer");

  return (
    <section
      className={cn(
        // The before: layer copies the section's background out to the viewport edges.
        "relative isolate bg-yellow-50 dark:bg-card py-16 md:py-32 before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:bg-inherit",
        className,
      )}
    >
     <SeoCta />
      <div className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 md:mt-24 lg:px-8">
        <footer>
          <Logo url={logo.url} className="w-fit dark:max-h-none dark:rounded-md dark:bg-white dark:px-2 dark:py-1">
            <LogoImage
              src={logo.src}
              alt={logo.alt}
              title={logo.title}
              className="h-10"
            />
          </Logo>
          <div className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {docSections.map((section) => (
              <div key={section}>
                <p className="mb-4 font-bold">{t(`${section}.title`)}</p>
                <ul className="space-y-4 text-muted-foreground">
                  {MENU_DOCS[section].flatMap(({ id }) => {
                    const doc = menuDocs[section][id];
                    if (!doc) return [];
                    return [
                      <li key={id} className="font-medium hover:text-primary">
                        <Link href={doc.href}>{doc.name}</Link>
                      </li>,
                    ];
                  })}
                </ul>
              </div>
            ))}
            {sections.map((section) => (
              <div key={section.key}>
                <p className="mb-4 font-bold">{t(`${section.key}.title`)}</p>
                <ul className="space-y-4 text-muted-foreground">
                  {section.links.map((link) => (
                    <li
                      key={link.key}
                      className="font-medium hover:text-primary"
                    >
                      <Link href={link.href}>
                        {t(`${section.key}.links.${link.key}`)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="sm:col-span-2">
              <ContactDetails
                className="mb-8"
                phoneClassName="text-2xl font-extrabold tracking-tight text-primary hover:text-primary/80 sm:text-3xl [&_svg]:size-6"
              />
              <ul className="mb-10 flex items-center gap-2 text-muted-foreground">
                <li className="font-medium">
                  <a
                    href="https://www.facebook.com/people/Conversion-Century-Ltd/100086510380518/"
                    aria-label="Facebook"
                    target="_blank"
                    rel={EXTERNAL_LINK_REL}
                  >
                    <span className="flex size-12 items-center justify-center rounded-full bg-muted transition-colors hover:text-primary">
                      <FaFacebookF className="size-6" aria-hidden="true" />
                    </span>
                  </a>
                </li>
                <li className="font-medium">
                  <a
                    href="https://www.instagram.com/conversioncentury/"
                    aria-label="Instagram"
                    target="_blank"
                    rel={EXTERNAL_LINK_REL}
                  >
                    <span className="flex size-12 items-center justify-center rounded-full bg-muted transition-colors hover:text-primary">
                      <FaInstagram className="size-6" aria-hidden="true" />
                    </span>
                  </a>
                </li>
                <li className="font-medium">
                  <a
                    href="https://www.linkedin.com/company/conversion-century/"
                    aria-label="LinkedIn"
                    target="_blank"
                    rel={EXTERNAL_LINK_REL}
                  >
                    <span className="flex size-12 items-center justify-center rounded-full bg-muted transition-colors hover:text-primary">
                      <FaLinkedin className="size-6" aria-hidden="true" />
                    </span>
                  </a>
                </li>
              </ul>
              <NewsletterForm />
              <PartnerBadges className="mt-10" />
            </div>
          </div>
          <div className="mt-24 flex flex-col flex-wrap justify-between gap-4 border-t pt-8 text-sm font-medium text-muted-foreground md:flex-row md:items-center">
            <span>{t("copyright", { year })}</span>
            {/* It reads the route params, which on private pages without
                prerendered params (offers/[id]) are only known per request. */}
            <Suspense fallback={<div className="h-9 w-52 rounded-full bg-muted" />}>
              <FooterLanguageSwitcher label={t("language")} />
            </Suspense>
            <ul className="flex flex-wrap gap-x-4 gap-y-2">
              <li className="whitespace-nowrap underline hover:text-primary">
                <Link href="/legal/terms-and-conditions">{t("terms")}</Link>
              </li>
              <li className="whitespace-nowrap underline hover:text-primary">
                <Link href="/legal/privacy-policy">{t("privacy")}</Link>
              </li>
              <li className="whitespace-nowrap underline hover:text-primary">
                <Link href="/legal/cookie-policy">{t("cookies")}</Link>
              </li>
              <li className="whitespace-nowrap">
                <CookieSettingsButton label={t("cookieSettings")} />
              </li>
            </ul>
          </div>
        </footer>
      </div>
    </section>
  );
};

export { Footer3 };
