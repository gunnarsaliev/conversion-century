import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "cn";

import { Link } from "@/i18n/navigation";

interface Feature18Item {
  title: string;
  description?: string | null;
  icon?: React.ReactNode;
  href?: string;
}

interface Feature18Props {
  heading: string;
  description?: string | null;
  features: Feature18Item[];
  className?: string;
}

const Feature18 = ({
  heading,
  description,
  features,
  className,
}: Feature18Props) => {
  const t = useTranslations("Common");
  return (
    <section
      className={cn(
        "relative py-32 before:absolute before:inset-y-0 before:left-1/2 before:w-screen before:-translate-x-1/2 before:bg-primary/10 before:[mask-image:url('https://deifkwefumgah.cloudfront.net/shadcnblocks/block/patterns/waves.svg')] before:[mask-size:64px_32px] before:[mask-repeat:repeat]",
        className,
      )}
    >
      <div className="absolute inset-y-0 left-1/2 w-screen -translate-x-1/2 bg-[radial-gradient(ellipse_at_center,var(--tw-gradient-stops))] from-transparent to-background"></div>
      <div className="container">
        <div className="relative">
          <h2 className="mb-8 max-w-xl text-2xl font-semibold tracking-tight text-balance lg:text-4xl">
            {heading}
          </h2>
          {description && (
            <p className="-mt-4 mb-8 max-w-2xl text-muted-foreground">
              {description}
            </p>
          )}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-10 rounded-lg border bg-background p-8"
              >
                <div>
                  {/* Icons hidden for now — restore this line and the title's mt-6 to bring them back. */}
                  {/* {feature.icon} */}
                  {/* Card titles are labels, not sections: a <p>, so the page
                      isn't mostly headings (flagged as over-optimization). */}
                  <p className="mb-2 font-medium tracking-tight">
                    {feature.title}
                  </p>
                  {feature.description && (
                    <p className="text-sm whitespace-pre-line text-muted-foreground">
                      {feature.description}
                    </p>
                  )}
                </div>
                {feature.href && (
                  <Link
                    href={feature.href}
                    className="flex items-center gap-2 text-sm font-medium"
                  >
                    {t("learnMore")}
                    <ChevronRight className="w-4" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export { Feature18, type Feature18Props };
