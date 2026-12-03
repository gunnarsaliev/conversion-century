import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getPayload } from "payload";
import config from "@payload-config";

import { cmsCache } from "@/lib/cms/cache";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Blog28, type Blog28Post } from "@/components/blog28";
import { PaginationNav } from "@/components/pagination-nav";
import { JsonLd } from "@/components/json-ld";
import { buildMetadata, mediaImage, truncate } from "@/lib/seo/metadata";
import { pageBreadcrumbs } from "@/lib/seo/pages";
import { graph, personSchema, profilePageSchema } from "@/lib/seo/schema";
import { getPathname } from "@/i18n/navigation";
import { authorPath, localizedUrl, toLocale } from "@/lib/seo/site";
import type { Media, User } from "../../../../../payload-types";
import { translated } from "@/utilities/findByLocalizedSlug";
import { PAGE_SIZE, paginatedMetadata } from "@/lib/pagination";

// An author's profile and posts: /authors/<slug> (authors/[slug]) and its
// ?page=N pages (authors/paged/[slug]/[page], see src/lib/pagination.ts).
// Prerendered: nothing here reads the request.

const formatDate = (value: string | null | undefined, locale: string) => {
  if (!value) return "";
  // Sofia time, matching the calendar ribbon on the card (blog28.tsx).
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Europe/Sofia",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(value));
};

// By slug, or by id for links from before authors had slugs (the page
// redirects those to the slug URL). The Local API bypasses Users'
// login-gated `read` access — needed so a logged-out visitor can view this
// public author page. Cached across requests.
async function getAuthor(slug: string, locale: string) {
  "use cache";
  cmsCache("users", "media");
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: "users",
    where: { slug: { equals: slug } },
    locale: toLocale(locale),
    depth: 1,
    limit: 1,
  });
  if (docs[0]) return docs[0];
  if (!/^\d+$/.test(slug)) return null;
  return payload
    .findByID({ collection: "users", id: slug, locale: toLocale(locale), depth: 1 })
    .catch(() => null);
}

// Authors with a published post, prerendered at build time.
export async function authorSlugs() {
  "use cache";
  cmsCache("blog", "users");
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: "blog",
    where: { _status: { equals: "published" } },
    depth: 1,
    pagination: false,
    select: { author: true },
    populate: { users: { slug: true } },
  });
  const slugs = new Set(
    docs.flatMap((post) =>
      post.author && typeof post.author === "object" && post.author.slug
        ? [post.author.slug]
        : [],
    ),
  );
  return [...slugs];
}

// The author's posts, one page. Cached across requests.
async function getAuthorPosts(authorId: number, locale: string, page: number) {
  "use cache";
  cmsCache("blog", "media");
  const payload = await getPayload({ config });
  return payload.find({
    collection: "blog",
    locale: locale as "en" | "bg",
    depth: 1,
    limit: PAGE_SIZE,
    page,
    sort: "-publishedAt",
    select: {
      title: true,
      slug: true,
      excerpt: true,
      publishedAt: true,
      featuredImage: true,
      categories: true,
    },
    where: {
      author: { equals: authorId },
      _status: { equals: "published" },
      ...translated,
    },
  });
}

// Public name only — never fall back to the email in metadata.
const publicName = (author: User) =>
  [author.firstName, author.lastName].filter(Boolean).join(" ");

// "<name>, <job title> | CC", like the CMS-written titles elsewhere. The job
// title is localized, so the two language versions differ, and the title
// isn't just the name in the <h1>.
async function authorTitle(author: User, locale: string) {
  const t = await getTranslations({ locale, namespace: "AuthorPage" });
  const name = publicName(author);
  const jobTitle = author.jobTitle?.trim();
  return jobTitle ? t("title", { name, jobTitle }) : t("titleNoJobTitle", { name });
}

// Fallback when the author has no meta description or bio: a sentence with
// their name and role (the job title alone was 2–3 words).
async function authorDescription(author: User, locale: string) {
  const t = await getTranslations({ locale, namespace: "AuthorPage" });
  const name = publicName(author);
  const title = author.jobTitle?.trim();
  if (!title) return t("descriptionNoTitle", { name });
  // Mid-sentence in Bulgarian: "…, старши SEO специалист в …". Only when the
  // second letter is lowercase, so acronyms (SEO, PPC) keep their case.
  const jobTitle =
    locale === "bg" && /^\p{Lu}\p{Ll}/u.test(title)
      ? title[0].toLocaleLowerCase("bg") + title.slice(1)
      : title;
  return t("description", { name, jobTitle });
}

export async function authorMetadata(
  rawLocale: string,
  slug: string,
  page: number,
): Promise<Metadata> {
  const locale = toLocale(rawLocale);
  const author = await getAuthor(slug, locale);

  if (!author || !publicName(author)) return {};

  const t = await getTranslations("Pagination");
  return paginatedMetadata(
    buildMetadata({
      title: await authorTitle(author, locale),
      description:
        author.meta?.description || truncate(author.about) || (await authorDescription(author, locale)),
      path: authorPath(author),
      locale,
      image: mediaImage(author.profileImage),
    }),
    page,
    t("page", { page }),
  );
}

export async function AuthorProfile({
  locale,
  slug,
  page,
}: {
  locale: string;
  slug: string;
  page: number;
}) {
  setRequestLocale(locale);

  const author = await getAuthor(slug, locale);

  if (!author) {
    notFound();
  }

  const path = authorPath(author);
  if (path !== `/authors/${slug}`) {
    const target = getPathname({ href: path, locale: toLocale(locale) });
    permanentRedirect(page > 1 ? `${target}?page=${page}` : target);
  }

  const name = [author.firstName, author.lastName].filter(Boolean).join(" ") || author.email;

  const avatar =
    author.profileImage && typeof author.profileImage === "object"
      ? (author.profileImage as Media)
      : null;

  const seoLocale = toLocale(locale);
  const fullName = publicName(author);

  return (
    <div>
      {fullName && (
        <JsonLd
          data={graph(
            await pageBreadcrumbs(seoLocale, ["blog", { name: fullName, path }]),
            profilePageSchema(
              seoLocale,
              localizedUrl(path, seoLocale),
              personSchema({
                locale: seoLocale,
                id: author.id,
                slug: author.slug,
                name: fullName,
                jobTitle: author.jobTitle,
                image: avatar?.url,
              }),
            ),
          )}
        />
      )}
      <div className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 md:pt-24 lg:px-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <Avatar className="h-20 w-20 border">
            {avatar?.url && <AvatarImage src={avatar.url} alt={name} />}
            <AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-3xl font-bold md:text-4xl">{name}</h1>
            {author.jobTitle && (
              <p className="mt-1 text-muted-foreground">{author.jobTitle}</p>
            )}
          </div>
          {author.about && (
            <p className="max-w-2xl whitespace-pre-line text-muted-foreground">
              {author.about}
            </p>
          )}
        </div>
      </div>

      <AuthorPosts
        authorId={author.id}
        name={name}
        avatarUrl={avatar?.url ?? undefined}
        path={path}
        locale={locale}
        page={page}
      />
    </div>
  );
}

async function AuthorPosts({
  authorId,
  name,
  avatarUrl,
  path,
  locale,
  page,
}: {
  authorId: number;
  name: string;
  avatarUrl?: string;
  path: string;
  locale: string;
  page: number;
}) {
  const tCategories = await getTranslations("BlogCategories");
  const tAuthor = await getTranslations("AuthorPage");
  const { docs: posts, totalPages } = await getAuthorPosts(authorId, locale, page);

  if (page > 1 && page > totalPages) notFound();

  const items: Blog28Post[] = posts.map((post) => {
    const image =
      post.featuredImage && typeof post.featuredImage === "object"
        ? (post.featuredImage as Media)
        : null;

    return {
      date: formatDate(post.publishedAt, locale),
      publishedAt: post.publishedAt ?? undefined,
      author: name,
      authorAvatar: avatarUrl,
      title: post.title,
      image: image?.url ?? "",
      link: `/blog/${post.slug ?? post.id}`,
      description: post.excerpt ?? "",
      categories: (post.categories ?? []).map((c) => tCategories(c)),
    };
  });


  return (
    // The h2 between the profile's h1 and the post cards' h3s.
    <Blog28 heading="" description={tAuthor("posts", { name })} posts={items}>
      <PaginationNav basePath={path} page={page} totalPages={totalPages} />
    </Blog28>
  );
}
