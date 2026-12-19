import type { PublicEvents } from '@features/events/event'
import { button } from '@lib/ui'

import Container from '@components/shared/Container'
import EventAvailability from '@components/site/event/EventAvailability'
import NewsletterForm from '@components/site/forms/NewsletterForm'

/**
 * A basalt slab over the foot of the opening's fire circle: the next evening
 * with its place, how many seats are free and the one action; while none is
 * planned, the sign-up for the dates. Without event data (a failed read) it says
 * so and offers to load the page again.
 */
interface Props {
  events: PublicEvents | null
}

export default function NextEvening({ events }: Props) {
  const next = events?.events[0]

  return (
    <section id="termine" aria-labelledby="naechster-abend" class="relative z-10 -mt-6 md:-mt-10">
      <Container>
        <div class="surface-dark cut-lg grid items-center gap-x-12 gap-y-6 border-l-8 border-accent px-6 py-8 md:px-12 md:py-10 lg:grid-cols-12">
          {next ? (
            <>
              <div class="lg:col-span-8">
                <h2 id="naechster-abend" class="font-sans text-md font-semibold text-link">
                  Nächster Männerkreis
                </h2>
                <p class="mt-2 font-display text-section font-extrabold">
                  {/* The weekday on its own line, the date whole on the next: no line ever starts with the year or the month. */}
                  <time datetime={next.view.datetime}>
                    {next.view.title.map((line) => (
                      <span class="block">{line} </span>
                    ))}
                  </time>
                </p>
                <p class="mt-3">
                  {[next.view.facts.time, next.view.facts.place].filter(Boolean).join(', ')}. {next.view.facts.seats}.
                </p>
              </div>
              {next.view.action && (
                <div class="sm:w-fit lg:col-span-4 lg:justify-self-end">
                  <a
                    class={button({ size: 'lg', block: true })}
                    href={next.view.action.href}
                    data-umami-event="cta-click"
                    data-umami-event-location="home-next"
                  >
                    {next.view.state === 'full' ? 'Zum Termin' : 'Platz reservieren'}
                  </a>
                </div>
              )}
            </>
          ) : events ? (
            <>
              <div class="lg:col-span-5">
                <h2 id="naechster-abend" class="font-sans text-md font-semibold text-link">
                  Nächster Männerkreis
                </h2>
                <p class="mt-2 font-display text-section font-extrabold">Der Termin steht noch aus</p>
              </div>
              <div class="lg:col-span-7">
                <NewsletterForm id="newsletter-next" context={{ location: 'home-next' }} />
              </div>
            </>
          ) : (
            <div class="lg:col-span-12">
              <h2 id="naechster-abend" class="sr-only">
                Nächster Männerkreis
              </h2>
              <EventAvailability data={null} />
            </div>
          )}
        </div>
      </Container>
    </section>
  )
}
