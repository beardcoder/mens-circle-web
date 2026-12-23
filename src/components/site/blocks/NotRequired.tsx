import type { PropsWithChildren } from 'hono/jsx'

import Section from '@components/site/ui/Section'

interface Props extends PropsWithChildren {
  anchor: string
  title: string
}

export default function NotRequired({ anchor, title, children }: Props) {
  return (
    <Section id={anchor} ground="alt" cut="up" labelledby={`${anchor}-title`}>
      <div class="@container">
        <h2 id={`${anchor}-title`} data-reveal class="text-poster whitespace-nowrap">
          {title}
        </h2>
      </div>
      <ul class="mt-10 border-t-4 border-line-bold md:mt-14">{children}</ul>
    </Section>
  )
}

export function NotRequiredItem({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <li class="grid gap-x-grid gap-y-3 border-b-2 border-line-bold py-5 md:grid-cols-12 md:items-center md:py-6">
      <h3 class="text-[clamp(2rem,4.2vw,3.75rem)] leading-none md:col-span-7">
        <span class="sr-only">Nicht nötig: </span>
        <span data-strike>{title}</span>
      </h3>
      <p class="max-w-[46ch] md:col-span-5">{children}</p>
    </li>
  )
}
