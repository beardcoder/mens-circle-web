import type { PropsWithChildren } from '@kitajs/html'
import Section from '@components/site/ui/Section'

/**
 * What a man does not have to do: the title on one line across the window, then
 * one row per thing, struck with an ember stroke, the reason beside it. The rows
 * step in and out from the left edge (`NotRequiredItem`), the land's broken edge.
 */
interface Props extends PropsWithChildren {
  anchor: string
  title: string
}

export default function NotRequired({ anchor, title, children }: Props) {
  return (
    <Section id={anchor} ground="alt" cut="up" labelledby={`${anchor}-title`}>
      <h2 id={`${anchor}-title`} data-reveal class="text-poster whitespace-nowrap md:-ml-[calc(var(--edge)*0.6)]">
        {title}
      </h2>
      <ul class="mt-12 -mr-(--edge) border-t-2 border-line-bold">{children}</ul>
    </Section>
  )
}
