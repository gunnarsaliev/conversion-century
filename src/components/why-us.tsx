import { useTranslations } from 'next-intl'

// Default cards; copy lives in the `WhyUs` messages (`items.<key>`).
const FEATURE_KEYS = [
  'evolvingPriorities',
  'strategyImplementation',
  'seniorSpecialists',
  'completeSupport',
  'proactive',
  'transparent',
] as const

type WhyUsProps = {
  items?: { title: string; description?: string | null }[] | null
}

export function WhyUs({ items }: WhyUsProps = {}) {
  const t = useTranslations('WhyUs')
  const cards = items?.length
    ? items
    : FEATURE_KEYS.map((key) => ({
        title: t(`items.${key}.title`),
        description: t(`items.${key}.description`),
      }))

  return (
    <div className="my-12">
    <h2 className="mb-10 max-w-2xl text-3xl font-black leading-[1.05] tracking-[-0.03em] sm:text-4xl md:mb-16 md:text-6xl md:leading-[0.98] md:tracking-[-0.04em]">
      {t.rich('heading', { br: () => <br /> })}
    </h2>

        <div className="grid grid-cols-1 gap-x-12 gap-y-12 md:grid-cols-3 md:gap-y-10 lg:gap-x-20">
          {cards.map((feature) => (
            <article key={feature.title}>
              {/* A label, not a section heading (see feature18.tsx). */}
              <p className="mb-3 text-lg font-bold leading-snug tracking-[-0.015em] md:text-xl">
                {feature.title}
              </p>
              <p className="max-w-sm text-[15px] leading-relaxed text-[#59615d] dark:text-muted-foreground md:text-base">
                {feature.description}
              </p>
            </article>
          ))}
        </div>
      </div>
  )
}