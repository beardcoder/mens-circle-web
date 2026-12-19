import type { Children } from '@kitajs/html'
import Section from '@components/site/ui/Section'

interface Props {
  anchor: string
  title: string
  subtitle: string
  /** The steps, each a `JourneyStep`. */
  steps: Children
}

export default function JourneySteps({ anchor, title, subtitle, steps }: Props) {
  return (
    <Section id={anchor} cut="down" labelledby="ablauf-title">
      <div itemscope itemtype="https://schema.org/ItemList">
        <meta itemprop="name" content={title} />
        <meta itemprop="description" content={subtitle} />
        <div class="grid gap-6 md:grid-cols-12">
          <h2 id="ablauf-title" data-reveal class="text-section md:col-span-6">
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
