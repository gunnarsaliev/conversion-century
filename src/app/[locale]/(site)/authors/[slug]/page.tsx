import { AuthorProfile, authorMetadata, authorSlugs } from "../author-page";

// Page 1; ?page=N is authors/paged/[slug]/[page].

type AuthorPageProps = {
  params: Promise<{ locale: string; slug: string }>;
};

export async function generateStaticParams() {
  const slugs = await authorSlugs();
  return (slugs.length > 0 ? slugs : ["_"]).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: AuthorPageProps) {
  const { locale, slug } = await params;
  return authorMetadata(locale, slug, 1);
}

export default async function AuthorPage({ params }: AuthorPageProps) {
  const { locale, slug } = await params;
  return <AuthorProfile locale={locale} slug={slug} page={1} />;
}
