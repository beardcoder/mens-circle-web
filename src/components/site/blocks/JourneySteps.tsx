import type { Child, PropsWithChildren } from 'hono/jsx'

import Section from '@components/site/ui/Section'

interface Props {
  anchor: string
  title: string
  subtitle: string
  /** The steps, each a `JourneyStep`. */
  steps: Child
}

export default function JourneySteps({ anchor, title, subtitle, steps }: Props) {
  return (
    <Section id={anchor} cut="down" labelledby={`${anchor}-title`}>
      <div itemscope itemtype="https://schema.org/ItemList">
        <meta itemprop="name" content={title} />
        <meta itemprop="description" content={subtitle} />
        <div class="grid gap-6 md:grid-cols-12">
          <h2 id={`${anchor}-title`} data-reveal class="text-section md:col-span-6">
            {title}
          </h2>
          <p class="text-lg md:col-span-5 md:col-start-8">{subtitle}</p>
        </div>
        <ol role="list" class="mt-24 grid gap-x-10 gap-y-20 sm:grid-cols-2 lg:mt-48 lg:-mr-(--edge) lg:grid-cols-4">
          {steps}
        </ol>
      </div>
    </Section>
  )
}

/** A numeral in the ember standing on a thick rule, the step's name and words under it. */
export function JourneyStep({ title, number, children }: PropsWithChildren<{ title: string; number: number }>) {
  return (
    <li itemprop="itemListElement" itemscope itemtype="https://schema.org/ListItem" class="border-t-4 border-line-bold pr-6">
      <meta itemprop="position" content={String(number)} />
      <span aria-hidden="true" data-reveal class="mt-[-0.55em] block w-max bg-surface pr-3 font-display text-index font-extrabold text-accent">
        {number}
      </span>
      <h3 itemprop="name" class="mt-5 text-sub">
        {title}
      </h3>
      <p itemprop="description" class="mt-3">
        {children}
      </p>
    </li>
  )
}
