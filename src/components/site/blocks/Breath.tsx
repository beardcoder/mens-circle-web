import type { Children, PropsWithChildren } from '@kitajs/html'
import BreathPacer from '@components/site/brand/BreathPacer'
import Section from '@components/site/ui/Section'

/**
 * The breath, on the dark ground: the breath curve across the whole width (rise
 * four parts, fall six, an ember segment travelling along it), the title, the
 * text (children) and the points (prop `points`, one `<li>` each), the pacer
 * beside them, and one participant's words about it (prop `quote`, `byline`).
 */
interface Props extends PropsWithChildren {
  anchor: string
  title: string
  note: string
  byline: string
  points?: Children
  quote?: Children
}

const curve = '0,90 80,10 200,90 280,10 400,90 480,10 600,90 680,10 800,90 880,10 1000,90'

export default function Breath({ anchor, title, note, byline, points, quote, children }: Props) {
  return (
    <Section id={anchor} ground="dark" cut="up" space="none" labelledby={`${anchor}-title`} innerClass="max-w-none! px-0!">
      <svg aria-hidden="true" viewBox="0 0 1000 100" preserveAspectRatio="none" class="block h-24 w-full md:h-32">
        <polyline class="breath-line stroke-moss" stroke-width="2" points={curve} />
        <polyline data-breath-run class="breath-line stroke-accent" stroke-width="5" pathLength="100" points={curve} />
      </svg>
      <div class="mx-auto grid max-w-page items-center gap-x-grid gap-y-12 px-gutter pt-10 pb-14 md:gap-y-16 md:grid-cols-12 md:pt-20 md:pb-36">
        <div class="md:col-span-6">
          <h2 id={`${anchor}-title`} data-reveal class="text-section">
            {title}
          </h2>
          <p class="mt-6 max-w-[48ch] text-lg">{children}</p>
          <ul class="mt-8 max-w-[48ch] border-t border-moss [&>li]:flex [&>li]:gap-4 [&>li]:border-b [&>li]:border-moss [&>li]:py-4 [&>li]:before:mt-2 [&>li]:before:size-3 [&>li]:before:flex-none [&>li]:before:bg-accent [&>li]:before:[clip-path:polygon(50%_0,100%_50%,50%_100%,0_50%)]">
            {points}
          </ul>
          <p class="mt-6 max-w-[48ch] text-fg-muted">{note}</p>
        </div>
        <div class="md:col-span-6 md:col-start-7 md:-mr-[calc(var(--edge)*0.6)]">
          <BreathPacer class="max-w-64 md:max-w-2xl" />
          <p class="mt-6 text-center text-fg-muted">Atme vier Sekunden ein und sechs Sekunden aus. Bleib bei deinem Tempo, wenn sich das besser anfühlt.</p>
        </div>
      </div>
      {quote !== undefined && (
        <figure class="border-t border-moss">
          <div class="mx-auto grid max-w-page gap-x-grid gap-y-4 px-gutter pt-12 pb-16 md:py-16 lg:grid-cols-12 lg:items-baseline">
            <blockquote class="font-display text-quote font-extrabold lg:col-span-9">
              <p>{quote}</p>
            </blockquote>
            <figcaption class="text-fg-muted lg:col-span-3">{byline}</figcaption>
          </div>
        </figure>
      )}
    </Section>
  )
}
