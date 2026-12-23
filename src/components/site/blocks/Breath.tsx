import type { Child, PropsWithChildren } from 'hono/jsx'
import BreathPacer from '@components/site/brand/BreathPacer'
import Section from '@components/site/ui/Section'

interface Props extends PropsWithChildren {
  anchor: string
  title: string
  note: string
  byline: string
  points?: Child
  quote?: Child
}

export default function Breath({ anchor, title, note, byline, points, quote, children }: Props) {
  return (
    <Section id={anchor} ground="dark" cut="up" labelledby={`${anchor}-title`} innerClass="isolate">
      <div class="grid items-center gap-x-grid gap-y-12 lg:grid-cols-12">
        <div class="lg:col-span-6">
          <h2 id={`${anchor}-title`} data-reveal class="text-section">
            {title}
          </h2>
          <p class="mt-6 max-w-[48ch] text-lg">{children}</p>
          <ul class="mt-6 grid max-w-[48ch] gap-3 [&>li]:flex [&>li]:gap-4 [&>li]:before:mt-2 [&>li]:before:size-3 [&>li]:before:flex-none [&>li]:before:bg-accent [&>li]:before:[clip-path:polygon(50%_0,100%_50%,50%_100%,0_50%)]">
            {points}
          </ul>
          <p class="mt-6 max-w-[48ch] text-fg-muted">{note}</p>
        </div>
        <figure class="lg:col-span-6 lg:-mr-[calc(var(--edge)*0.7)]">
          <BreathPacer class="mx-auto max-w-[24rem] md:max-w-[34rem] lg:-my-12 lg:max-w-none" />
          <figcaption class="mx-auto mt-6 max-w-[38ch] text-center text-fg-muted lg:mt-16">
            Atme vier Sekunden ein und sechs Sekunden aus. Bleib bei deinem Tempo, wenn sich das besser anfühlt.
          </figcaption>
        </figure>
      </div>
      {quote !== undefined && (
        <figure class="mt-16 max-w-[24em] font-display text-quote md:mt-24">
          <blockquote class="font-extrabold text-balance">
            <p>{quote}</p>
          </blockquote>
          <figcaption class="mt-5 font-sans text-md text-fg-muted">{byline}</figcaption>
        </figure>
      )}
    </Section>
  )
}
