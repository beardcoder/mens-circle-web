import type { Children, PropsWithChildren } from '@kitajs/html'
import Section from '@components/site/ui/Section'

/**
 * The ground rules: the title and why we agree on them, then one row per rule
 * across the window, its first letter large in the ember (`Agreement`; the
 * letters spell CHAOS), and under them the host's own terms (prop `terms`, each a
 * `Term`).
 */
interface Props extends PropsWithChildren {
  anchor: string
  title: string
  intro: string
  terms?: Children
}

export default function Agreements({ anchor, title, intro, terms, children }: Props) {
  return (
    <Section id={anchor} cut="down" labelledby={`${anchor}-title`}>
      <div class="grid gap-6 md:grid-cols-12">
        <h2 id={`${anchor}-title`} data-reveal class="text-section md:col-span-6">
          {title}
        </h2>
        <p class="text-lg md:col-span-5 md:col-start-8">{intro}</p>
      </div>
      <ol class="-mx-(--edge) mt-14 border-t-4 border-line-bold">{children}</ol>
      <ul class="mt-10 grid gap-x-12 gap-y-8 md:mt-16 lg:grid-cols-3">{terms}</ul>
    </Section>
  )
}
