import type { PublicEvent } from '@lib/event'
import { button } from '@lib/ui'

import SeatBar from '@components/shared/SeatBar'
import ScheduleFailed from '@components/site/event/ScheduleFailed'
import NewsletterForm from '@components/site/forms/NewsletterForm'
import Section from '@components/site/ui/Section'

interface Props {
  events: PublicEvent[] | null
}

const kicker = 'font-sans text-md font-semibold text-link'

export default function NextEvening({ events }: Props) {
  const next = events?.[0]

  return (
    <Section id="termine" ground="dark" space="band" labelledby="naechster-abend" innerClass="grid items-end gap-x-grid gap-y-10 lg:grid-cols-12">
      {next ? (
        <>
          <div class="@container min-w-0 lg:col-span-7">
            <h2 id="naechster-abend" class={kicker}>
              Nächster Männerkreis
            </h2>
            <p class="mt-3 font-display text-date font-extrabold">
              <time datetime={next.view.datetime}>
                {next.view.title.map((line) => (
                  <span class="block whitespace-nowrap">{line} </span>
                ))}
              </time>
            </p>
          </div>
          <div class="grid gap-6 lg:col-span-5 lg:pb-2">
            <p class="text-lg">{[next.view.facts.time, next.view.facts.place].filter(Boolean).join(', ')}</p>
            <SeatBar seats={next.view.seats} text={next.view.facts.seats} />
            {next.view.action && (
              <a class={button({ size: 'lg', block: true })} href={next.view.action.href} data-umami-event="cta-click" data-umami-event-location="home-next">
                {next.view.state === 'full' ? 'Zum Termin' : 'Platz reservieren'}
              </a>
            )}
          </div>
        </>
      ) : events ? (
        <>
          <div class="@container lg:col-span-7">
            <h2 id="naechster-abend" class={kicker}>
              Nächster Männerkreis
            </h2>
            <p class="mt-3 font-display text-date font-extrabold text-balance">Der Termin steht noch aus</p>
          </div>
          <div class="lg:col-span-5">
            <NewsletterForm id="newsletter-next" context={{ location: 'home-next' }} />
          </div>
        </>
      ) : (
        <div class="lg:col-span-12">
          <h2 id="naechster-abend" class="sr-only">
            Nächster Männerkreis
          </h2>
          <ScheduleFailed />
        </div>
      )}
    </Section>
  )
}
