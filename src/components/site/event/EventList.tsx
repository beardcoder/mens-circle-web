import type { PublicEvent } from '@lib/event'
import { button, cx } from '@lib/ui'

import SeatBar from '@components/shared/SeatBar'
import ScheduleFailed from '@components/site/event/ScheduleFailed'
import NewsletterForm from '@components/site/forms/NewsletterForm'
import Section from '@components/site/ui/Section'
import WhatsAppGroup from '@components/site/WhatsAppGroup'

interface Props {
  events: PublicEvent[] | null
}

function Evening({ event }: { event: PublicEvent }) {
  const { view } = event
  const facts = [view.facts.time, view.facts.place, view.facts.fee].filter(Boolean)

  return (
    <li data-state={view.state} class="grid items-end gap-x-grid gap-y-6 border-b-2 border-line-bold py-8 md:py-10 lg:grid-cols-12">
      <h3 class="@container min-w-0 lg:col-span-6">
        <time datetime={view.datetime} class="block text-date">
          {view.title.map((line) => (
            <span class="block whitespace-nowrap">{line} </span>
          ))}
        </time>
      </h3>
      <div class="grid gap-5 lg:col-span-3">
        <ul role="list" class="text-lg">
          {facts.map((fact) => (
            <li>{fact}</li>
          ))}
        </ul>
        <SeatBar seats={view.seats} text={view.facts.seats} />
      </div>
      {view.action && (
        <p class="lg:col-span-3 lg:justify-self-end">
          <a
            href={view.action.href}
            class={cx(button({ variant: view.state === 'full' ? 'secondary' : 'primary', size: 'lg' }), 'whitespace-nowrap max-sm:w-full')}
            data-umami-event="cta-click"
            data-umami-event-location="event-landing"
            data-umami-event-state={view.state}
          >
            {view.action.label}
          </a>
        </p>
      )}
    </li>
  )
}

export default function EventList({ events }: Props) {
  const nothingPlanned = events?.length === 0

  return (
    <>
      {!nothingPlanned && (
        <Section id="naechster-termin" labelledby="termine-liste-title">
          <h2 id="termine-liste-title" class="text-sub">
            Die nächsten Treffen
          </h2>
          {events ? (
            <ul role="list" class="mt-5 border-t-4 border-line-bold">
              {events.map((event) => (
                <Evening event={event} />
              ))}
            </ul>
          ) : (
            <div class="mt-5 border-t-4 border-line-bold pt-8">
              <ScheduleFailed />
            </div>
          )}
        </Section>
      )}

      <Section
        id="benachrichtigung"
        ground="moss"
        space={nothingPlanned ? 'default' : 'band'}
        labelledby="benachrichtigung-title"
        class="scroll-mt-(--spacing-header)"
        innerClass="grid items-start gap-x-grid gap-y-6 lg:grid-cols-12"
      >
        <h2 id="benachrichtigung-title" class="text-section lg:col-span-7">
          {nothingPlanned ? 'Der nächste Termin steht noch aus' : 'Neue Termine per E-Mail'}
        </h2>
        <div class="lg:col-span-5">
          <p class="text-lg">Ich schicke dir eine Nachricht, sobald ein neuer Termin feststeht. Der Verteiler ist nur für Termine da.</p>
          <NewsletterForm id="event-newsletter" context={{ page: 'event-landing' }} class="mt-6" />
          <WhatsAppGroup />
        </div>
      </Section>
    </>
  )
}
