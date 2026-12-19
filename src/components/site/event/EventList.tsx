import site from '@data/site.json'
import type { PublicEvents } from '@features/events/event'
import { link } from '@lib/ui'

import EventSummary from '@components/shared/EventSummary'
import EventAvailability from '@components/site/event/EventAvailability'
import NewsletterForm from '@components/site/forms/NewsletterForm'
import Section from '@components/site/ui/Section'

interface Props {
  events: PublicEvents | null
}

/**
 * The dates on /event — what the page is for: every upcoming date as the same
 * EventSummary (the soonest first), and beside them, smaller, the way to hear
 * about the next ones. Three states: dates, none, and a failed read, which
 * never reads as "no date planned".
 */
export default function EventList({ events }: Props) {
  const whatsapp = site.whatsappCommunityLink

  return (
    <Section
      id="naechster-termin"
      labelledby="termine-liste-title"
      space="none"
      class="pt-group pb-section"
      innerClass="grid items-start gap-x-grid gap-y-12 lg:grid-cols-12"
    >
      <div class="min-w-0 lg:col-span-6">
        <h2 id="termine-liste-title" class="text-section">
          Die nächsten Treffen
        </h2>
        {events?.events.length ? (
          <ul role="list" class="mt-8 grid gap-y-16 border-t-4 border-line-bold pt-8">
            {events.events.map((event, i) => (
              <li>
                <EventSummary view={{ ...event.view, kicker: i === 0 ? 'Nächster Termin' : 'Weiterer Termin' }} location="event-landing" />
              </li>
            ))}
          </ul>
        ) : (
          <div class="mt-6">
            <EventAvailability data={events} />
          </div>
        )}
      </div>

      <aside
        id="benachrichtigung"
        aria-labelledby="benachrichtigung-title"
        class="scroll-mt-(--spacing-clearance) max-lg:mt-8 lg:sticky lg:top-(--spacing-clearance) lg:col-span-5 lg:col-start-8"
      >
        <h2 id="benachrichtigung-title" class="text-section">
          Neue Termine per E-Mail
        </h2>
        <p class="mt-4 text-md">Ich schicke dir eine Nachricht, sobald ein neuer Termin feststeht. Der Verteiler ist nur für Termine da.</p>
        <NewsletterForm id="event-newsletter" context={{ page: 'event-landing' }} class="mt-6" />
        {whatsapp && (
          <p class="mt-8" id="whatsapp-community">
            Für den Austausch zwischen den Treffen gibt es die{' '}
            <a class={link} href={whatsapp} target="_blank" rel="noopener noreferrer" data-umami-event="whatsapp-click" data-umami-event-type="community-join">
              WhatsApp-Gruppe
              <span class="sr-only"> (öffnet WhatsApp in einem neuen Tab)</span>
            </a>
            .
          </p>
        )}
      </aside>
    </Section>
  )
}
