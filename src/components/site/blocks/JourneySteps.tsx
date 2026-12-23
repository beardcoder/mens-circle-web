import type { Child, PropsWithChildren } from 'hono/jsx'

import StepDiagram, { type Step } from '@components/site/brand/StepDiagram'
import Section from '@components/site/ui/Section'

interface Props {
  anchor: string
  title: string
  subtitle: string
  steps: Child
}

export default function JourneySteps({ anchor, title, subtitle, steps }: Props) {
  return (
    <Section id={anchor} cut="down" labelledby={`${anchor}-title`}>
      <div itemscope itemtype="https://schema.org/ItemList">
        <meta itemprop="name" content={title} />
        <meta itemprop="description" content={subtitle} />
        <div class="grid items-end gap-x-grid gap-y-5 lg:grid-cols-12">
          <h2 id={`${anchor}-title`} data-reveal class="text-section lg:col-span-7">
            {title}
          </h2>
          <p class="max-w-[46ch] text-lg lg:col-span-5">{subtitle}</p>
        </div>
        <ol role="list" class="mt-12 grid gap-x-grid gap-y-12 sm:grid-cols-2 md:mt-16 lg:grid-cols-4">
          {steps}
        </ol>
      </div>
    </Section>
  )
}

export function JourneyStep({ title, number, drawing, children }: PropsWithChildren<{ title: string; number: number; drawing: Step }>) {
  return (
    <li
      itemprop="itemListElement"
      itemscope
      itemtype="https://schema.org/ListItem"
      class="grid grid-cols-[6rem_minmax(0,1fr)] content-start gap-x-6 sm:grid-cols-1"
    >
      <meta itemprop="position" content={String(number)} />
      <StepDiagram step={drawing} class="w-full max-sm:row-span-2 sm:max-lg:max-w-60" />
      <h3 itemprop="name" class="text-sub sm:mt-6">
        {title}
      </h3>
      <p itemprop="description" class="mt-3">
        {children}
      </p>
    </li>
  )
}
