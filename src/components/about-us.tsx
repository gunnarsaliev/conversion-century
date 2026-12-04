import {
  ArrowRight,
  FlaskConical,
  Handshake,
  MessagesSquare,
  Search,
  ShieldCheck,
  Sprout,
} from "lucide-react";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";

import { PartnerBadges } from "@/components/partner-badges";
import { Button } from "@/components/ui/button";
import type { TeamMember } from "@/lib/team-members";
import { CmsImage } from "@/components/cms-image";
import { Link } from "@/i18n/navigation";
import { mediaUrl } from "@/lib/client-testimonials";
import type { AboutPage } from "../../payload-types";

// The sections of the About page. Each takes its tab of the `about-page`
// collection as `content`; whatever is empty there (or all of it, without
// `content`) falls back to the `About` messages and the defaults below.

const HERO_IMAGE =
  "https://media.cc-hub.online/Cosmic%20Teamwork%20Around%20a%20Futuristic%20Table.png";

const STORY_YEARS = [
  "2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025", "2026",
] as const;

// ISO 3166 codes for the flag images; names come from Intl.DisplayNames.
const COUNTRY_CODES = ["us", "gb", "de", "ro", "gr", "hu", "fr", "es", "pt"] as const;

const PRINCIPLES = [
  { key: "understand", icon: "Search" },
  { key: "ownership", icon: "ShieldCheck" },
  { key: "communicate", icon: "MessagesSquare" },
  { key: "longTerm", icon: "Sprout" },
  { key: "learning", icon: "FlaskConical" },
  { key: "partners", icon: "Handshake" },
] as const;

// The icons a principle can use, by the name stored in the CMS.
const PRINCIPLE_ICONS = { Search, ShieldCheck, MessagesSquare, Sprout, FlaskConical, Handshake };

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm font-semibold tracking-wide text-primary-700 uppercase">{children}</p>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-3xl font-semibold tracking-tight text-balance lg:text-4xl">
      {children}
    </h2>
  );
}

function Paragraphs({ text, className }: { text: string; className?: string }) {
  return (
    <>
      {text.split("\n\n").map((paragraph) => (
        <p key={paragraph} className={className}>
          {paragraph}
        </p>
      ))}
    </>
  );
}

export function AboutHero({ content }: { content?: AboutPage["hero"] }) {
  const t = useTranslations("About.hero");

  return (
    <section className="container mx-auto grid items-center gap-12 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
      <div>
        <Eyebrow>{content?.eyebrow || t("eyebrow")}</Eyebrow>
        <h1 className="mt-4 text-3xl leading-tight font-semibold tracking-[-1px] text-balance sm:text-5xl lg:text-6xl">
          {content?.heading || t("heading")}
        </h1>
        <div className="mt-8 max-w-3xl space-y-4 text-lg text-muted-foreground">
          <Paragraphs text={content?.paragraphs || t("body")} />
        </div>
        <Button
          className="mt-10 h-12 rounded-full px-6 text-[15px]"
          render={<a href={content?.cta?.href || "#team"} />}
          nativeButton={false}
        >
          {content?.cta?.label || t("cta")}
          <ArrowRight className="size-4" />
        </Button>
      </div>
      {/* The page's largest image above the fold, so it's preloaded. */}
      <Image
        src={mediaUrl(content?.image) ?? HERO_IMAGE}
        alt={content?.imageAlt || t("imageAlt")}
        width={1536}
        height={1024}
        sizes="(min-width: 1024px) 50vw, 100vw"
        preload
        className="h-auto w-full rounded-2xl object-cover shadow-sm"
      />
    </section>
  );
}

export function AboutStory({ content }: { content?: AboutPage["story"] }) {
  const t = useTranslations("About.story");
  const years = content?.years?.length
    ? content.years
    : STORY_YEARS.map((year) => ({
        year,
        title: t(`years.${year}.title`),
        content: t(`years.${year}.content`),
      }));

  return (
    <section className="border-t border-border">
      <div className="container mx-auto grid gap-12 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16 lg:py-24">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Eyebrow>{content?.eyebrow || t("eyebrow")}</Eyebrow>
          <div className="mt-3">
            <SectionHeading>{content?.heading || t("heading")}</SectionHeading>
          </div>
        </div>
        <ol className="relative space-y-10 border-l border-border pl-8">
          {years.map(({ year, title, content: text }) => (
            <li key={year} className="relative">
              <span
                aria-hidden="true"
                className="absolute top-1.5 -left-[37px] size-[9px] rounded-full bg-primary ring-4 ring-background"
              />
              <p className="text-sm font-semibold text-primary-700">{year}</p>
              <h3 className="mt-1 text-xl font-semibold tracking-tight">{title}</h3>
              <div className="mt-3 space-y-3 text-base leading-relaxed text-muted-foreground">
                <Paragraphs text={text ?? ""} />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function AboutPeople({
  members,
  content,
}: {
  members: TeamMember[];
  content?: AboutPage["people"];
}) {
  const t = useTranslations("About.people");

  return (
    <section id="team" className="scroll-mt-24 border-t border-border">
      <div className="container mx-auto py-16 lg:py-24">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
          <div>
            <Eyebrow>{content?.eyebrow || t("eyebrow")}</Eyebrow>
            <div className="mt-3">
              <SectionHeading>{content?.heading || t("heading")}</SectionHeading>
            </div>
            <p className="mt-6 text-lg text-muted-foreground">
              {content?.lead || t("lead")}
            </p>
          </div>
          <div className="space-y-4 text-base leading-relaxed text-muted-foreground lg:pt-10">
            <Paragraphs text={content?.paragraphs || t("body")} />
          </div>
        </div>

        {members.length > 0 && (
          <ul className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {members.map((member) => (
              <li key={member.id}>
                <CmsImage
                  src={member.image}
                  alt={member.name}
                  sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
                  wrapperClassName="aspect-square rounded-2xl bg-muted"
                />
                <p className="mt-3 text-sm font-semibold">
                  {/* Authors link to their articles (E-E-A-T: who writes here). */}
                  {member.authorHref ? (
                    <Link href={member.authorHref} className="underline-offset-4 hover:text-primary hover:underline">
                      {member.name}
                    </Link>
                  ) : (
                    member.name
                  )}
                </p>
                {member.role && <p className="text-sm text-muted-foreground">{member.role}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function AboutMarkets({ content }: { content?: AboutPage["markets"] }) {
  const t = useTranslations("About.markets");
  const locale = useLocale();
  const countryCodes = content?.countries?.length
    ? content.countries.map(({ code }) => code.toLowerCase())
    : COUNTRY_CODES;
  const regionNames = new Intl.DisplayNames([locale], { type: "region" });

  return (
    <section className="border-t border-border">
      <div className="container mx-auto py-16 text-center lg:py-24">
        <div className="mx-auto max-w-3xl">
          <Eyebrow>{content?.eyebrow || t("eyebrow")}</Eyebrow>
          <div className="mt-3">
            <SectionHeading>{content?.heading || t("heading")}</SectionHeading>
          </div>
          <p className="mt-6 text-lg text-muted-foreground">
            {content?.lead || t("lead")}
          </p>
          <p className="mt-8 text-sm font-medium text-foreground/80">
            {content?.spans || t("spans")}
          </p>
        </div>
        <ul className="mx-auto mt-4 flex max-w-4xl flex-wrap justify-center gap-2">
          {countryCodes.map((code) => (
            <li
              key={code}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 py-1.5 pr-4 pl-2 text-sm"
            >
              <img
                src={`https://api.iconify.design/flag/${code}-4x3.svg`}
                alt=""
                width={20}
                height={15}
                className="h-[15px] w-5 rounded-[3px] object-cover ring-1 ring-border"
              />
              {regionNames.of(code.toUpperCase())}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function AboutCollaboration({ content }: { content?: AboutPage["collaboration"] }) {
  const t = useTranslations("About.collaboration");

  return (
    <section className="border-t border-border">
      <div className="container mx-auto grid gap-8 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
        <div>
          <Eyebrow>{content?.eyebrow || t("eyebrow")}</Eyebrow>
          <div className="mt-3">
            <SectionHeading>{content?.heading || t("heading")}</SectionHeading>
          </div>
          <p className="mt-6 text-xl font-medium text-balance">
            {content?.lead || t("lead")}
          </p>
        </div>
        <div className="space-y-4 text-base leading-relaxed text-muted-foreground lg:pt-10">
          <Paragraphs text={content?.paragraphs || t("body")} />
        </div>
      </div>
    </section>
  );
}

export function AboutPartners({ content }: { content?: AboutPage["partners"] }) {
  const t = useTranslations("About.partners");

  return (
    <section className="border-t border-border">
      <div className="container mx-auto grid items-center gap-8 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
        <div>
          <Eyebrow>{content?.eyebrow || t("eyebrow")}</Eyebrow>
          <div className="mt-3">
            <SectionHeading>{content?.heading || t("heading")}</SectionHeading>
          </div>
          <p className="mt-6 text-base leading-relaxed text-muted-foreground">
            {content?.description || t("body")}
          </p>
        </div>
        <PartnerBadges
          className="justify-center gap-8 lg:justify-end"
          badgeClassName="size-32 sm:size-40"
        />
      </div>
    </section>
  );
}

export function AboutMission({ content }: { content?: AboutPage["mission"] }) {
  const t = useTranslations("About.mission");

  return (
    <section className="container mx-auto py-8 lg:py-12">
      <div className="rounded-3xl bg-muted/60 px-6 py-12 sm:px-12 lg:px-16 lg:py-16">
        <Eyebrow>{content?.eyebrow || t("eyebrow")}</Eyebrow>
        <p className="mt-4 max-w-4xl text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-4xl">
          {content?.statement || t("statement")}
        </p>
        <div className="mt-8 grid gap-6 text-base leading-relaxed text-muted-foreground md:grid-cols-2 md:gap-12">
          <Paragraphs text={content?.paragraphs || t("body")} />
        </div>
      </div>
    </section>
  );
}

export function AboutPrinciples({ content }: { content?: AboutPage["principles"] }) {
  const t = useTranslations("About.principles");
  const items = content?.items?.length
    ? content.items
    : PRINCIPLES.map(({ key, icon }) => ({
        icon,
        title: t(`items.${key}.title`),
        content: t(`items.${key}.content`),
      }));

  return (
    <section className="container mx-auto py-16 lg:py-24">
      <div className="max-w-3xl">
        <Eyebrow>{content?.eyebrow || t("eyebrow")}</Eyebrow>
        <div className="mt-3">
          <SectionHeading>{content?.heading || t("heading")}</SectionHeading>
        </div>
      </div>
      <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ title, content: text, icon }) => {
          const Icon = PRINCIPLE_ICONS[icon as keyof typeof PRINCIPLE_ICONS];
          return (
            <li key={title} className="rounded-2xl border border-border bg-card p-6">
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                {Icon && <Icon className="size-5" />}
              </span>
              <h3 className="mt-5 text-lg font-semibold tracking-tight">{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{text}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
