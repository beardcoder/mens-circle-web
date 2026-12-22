import type { PropsWithChildren } from 'hono/jsx'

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

interface ItemProps extends PropsWithChildren {
  title: string
  /** How far the title steps in from the left, in percent of its column (less on phones, more on wide
   *  windows). Only the title steps: the reasons keep one column, so they read as one list. */
  indent: number
}

/** One thing a man does not have to do, struck, and the reason beside it. */
export function NotRequiredItem({ title, indent, children }: ItemProps) {
  return (
    <li class="grid gap-x-12 gap-y-3 border-b-2 border-line-bold py-6 pr-(--edge) md:grid-cols-12 md:items-baseline md:py-7" style={`--indent: ${indent}%`}>
      <h3 class="pl-[calc(var(--indent)*0.4)] text-[clamp(2rem,4.6vw,4.25rem)] leading-none md:col-span-7 md:pl-(--indent) xl:pl-[calc(var(--indent)*1.5)]">
        <span class="sr-only">Nicht nötig: </span>
        <span data-strike>{title}</span>
      </h3>
      <p class="max-w-[46ch] md:col-span-5">{children}</p>
    </li>
  )
}
