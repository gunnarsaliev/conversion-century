import { cache } from "react";
import type { Metadata } from "next";
import { Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Faq28 } from "@/components/faq28";
import { Hero104 } from "@/components/hero104";
import { getHomeHero } from "@/lib/home-hero";
import { ClientLogos } from "@/components/client-logos";
import { Testimonial30 } from "@/components/testimonial30";
import { getClientTestimonials } from "@/lib/client-testimonials";
import { slugStaticParams } from "@/lib/cms/slugs";
import { findByLocalizedSlug } from "@/utilities/findByLocalizedSlug";
import { getRelated, getServiceCaseStudies } from "@/lib/cms/related";
import { RelatedLinks } from "@/components/related-links";
import { Hero297 } from "@/components/hero297";
import { Feature67 } from "@/components/feature67";
import { Feature99 } from "@/components/feature99";
import { Feature18 } from "@/components/feature18";
import { RightChoice } from "@/components/right-choice";
import Priorities from "@/components/priorities";
import { WhyUs } from "@/components/why-us";
import { JsonLd } from "@/components/json-ld";
import { buildMetadata, mediaImage, truncate } from "@/lib/seo/metadata";
import { localizedDocPath, pageBreadcrumbs } from "@/lib/seo/pages";
import { graph, faqSchema, serviceSchema } from "@/lib/seo/schema";
import { toLocale } from "@/lib/seo/site";

type ServiceDetailPageProps = {
  params: Promise<{ locale: string; slug: string }>;
};

type ListItem = { text: string; id?: string | null };

// Local API bypasses access control, so hide drafts explicitly.
const getService = cache(async (slug: string, locale: string) => {
  const service = await findByLocalizedSlug("services", slug, locale);
  return service?._status === "published" ? service : null;
});

// Paragraph fields are stored as one textarea separated by blank lines.
function splitParagraphs(text?: string | null) {
  return (text ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function Paragraphs({ text }: { text?: string | null }) {
  return splitParagraphs(text).map((p, i) => (
    <p key={i} className="mt-4 text-muted-foreground">
      {p}
    </p>
  ));
}

function CheckList({ items }: { items?: ListItem[] | null }) {
  if (!items?.length) return null;
  return (
    <ul className="mt-6 flex flex-col gap-3">
      {items.map((item, i) => (
        <li key={item.id ?? i} className="flex gap-3">
          <Check className="mt-1 size-5 shrink-0 text-primary" />
          <span>{item.text}</span>
        </li>
      ))}
    </ul>
  );
}

function SectionHeading({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <h2 className="text-3xl font-semibold tracking-tight">
      {children}
    </h2>
  );
}

type HeadingSection = {
  heading?: string | null;
  paragraphs?: string | null;
  listIntro?: string | null;
  list?: ListItem[] | null;
};

function HeadingListSection({ section }: { section?: HeadingSection | null }) {
  if (!section?.heading) return null;
  return (
    <section className="mt-24">
      <SectionHeading>{section.heading}</SectionHeading>
      <Paragraphs text={section.paragraphs} />
      {section.listIntro && (
        <p className="mt-6 font-medium">{section.listIntro}</p>
      )}
      <CheckList items={section.list} />
    </section>
  );
}

// Published docs are prerendered at build; new ones render on first visit
// and are then cached.
export const generateStaticParams = slugStaticParams("services");

export async function generateMetadata({
  params,
}: ServiceDetailPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const service = await getService(slug, locale);

  if (!service) return {};

  return buildMetadata({
    title: service.meta?.title || service.name,
    description: service.meta?.description || truncate(service.hero?.description),
    path: await localizedDocPath("services", service.id, "/services"),
    locale: toLocale(locale),
    image: mediaImage(service.meta?.image) ?? mediaImage(service.image),
    noindex: service.meta?.noindex,
  });
}

export default async function ServiceDetailPage({
  params,
}: ServiceDetailPageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const service = await getService(slug, locale);

  if (!service) {
    notFound();
  }

  const image =
    service.image && typeof service.image === "object" ? service.image : null;


  const [testimonials, homeHero, otherServices, caseStudies, t, tCommon] = await Promise.all([
    getClientTestimonials(),
    getHomeHero(),
    getRelated("services", locale, service.id),
    getServiceCaseStudies(service.id, locale),
    getTranslations("ServicesPage"),
    getTranslations("Common"),
  ]);

  const { hero, partnership, whatIs, includes, process, fit, whyUs, faq } =
    service;

  const seoLocale = toLocale(locale);
  const path = await localizedDocPath("services", service.id, "/services");

  return (
    <div>
      <JsonLd
        data={graph(
          await pageBreadcrumbs(seoLocale, ["services", { name: service.name, path }]),
          serviceSchema({
            locale: seoLocale,
            path,
            name: service.name,
            description: service.meta?.description || service.hero?.description,
            image: image?.url,
          }),
          faqSchema(service.faq?.items),
        )}
      />
      <nav
        aria-label={tCommon("breadcrumb")}
        className="mx-auto max-w-7xl px-4 pt-8 text-sm text-muted-foreground sm:px-6 lg:px-8"
      >
        <Link href="/" className="hover:text-foreground">
          {tCommon("home")}
        </Link>
        {" / "}
        <Link href="/services" className="hover:text-foreground">
          {t("breadcrumb")}
        </Link>
        {" / "}
        <span className="text-foreground">{service.name}</span>
      </nav>

      <Hero104
        heading={hero?.heading || service.name}
        description={hero?.description ?? undefined}
        highlights={hero?.highlights?.map((h) => h.text)}
        avatars={homeHero.avatars}
        socialProof={homeHero.socialProof}
        image={
          image?.url
            ? { src: image.url, alt: image.alt ?? service.name }
            : undefined
        }
      />

      {partnership?.heading && (
        <Hero297
          badge={
            partnership.eyebrow ? { text: partnership.eyebrow } : undefined
          }
          heading={partnership.heading}
          description={partnership.paragraphs ?? ""}
        />
      )}

      {includes?.heading && includes.items && includes.items.length > 0 && (
        <Feature18
        heading={includes.heading}
        description={includes.description}
        features={includes.items.map((item) => ({
          title: item.title,
          description: item.paragraphs,
        }))}
        />
      )}

      {whatIs?.heading && (
        <Hero297
          heading={whatIs.heading}
          description={whatIs.paragraphs ?? ""}
        />
      )}

      <Priorities section={service.priorities} />

      {process?.heading && process.steps && process.steps.length > 0 && (
        <Feature99
          heading={process.heading}
          steps={process.steps}
          note={process.note}
        />
      )}

      {(fit?.rightChoice?.heading || fit?.notRight?.heading) && (
        <RightChoice
          rightChoice={{
            ...fit.rightChoice,
            list: fit.rightChoice?.list?.map((item) => item.text),
          }}
          notRight={{
            ...fit.notRight,
            paragraphs: splitParagraphs(fit.notRight?.paragraphs),
          }}
        />
      )}

      <WhyUs />
      <ClientLogos />
      <Priorities section={service.measurement} />
      <Priorities section={service.teamExtension} className="bg-yellow-50 py-16" />

      <Testimonial30 testimonials={testimonials} />

      {caseStudies.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <RelatedLinks heading={t("caseStudies")} items={caseStudies} />
        </section>
      )}

      {faq?.items && faq.items.length > 0 ? (
        <Faq28
          heading={faq.heading ?? undefined}
          items={faq.items.map(({ question, answer }) => ({ question, answer }))}
        />
      ) : (
        <Faq28 />
      )}

      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <RelatedLinks heading={t("otherServices")} items={otherServices} />
      </section>
    </div>
  );
}
