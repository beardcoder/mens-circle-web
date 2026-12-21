import type { PropsWithChildren } from 'hono/jsx'
import { cx } from '@lib/ui'
import { type EventDTO, eventView } from '@lib/event'
import { eventDay, formatTimeRange } from '@lib/time'

import Container from '@components/shared/Container'
import Icon from '@components/shared/Icon'
import Fact from '@components/site/blocks/Fact'
import FireCircle from '@components/site/brand/FireCircle'
import CalendarButton from '@components/site/event/CalendarButton'
import EventDock from '@components/site/event/EventDock'
import Button from '@components/site/ui/Button'

/** The opening of an event page; the registration comes in as children. */
interface Props extends PropsWithChildren {
  event: EventDTO
}

/** A quiet link beside an action or under a fact: underlined, with a small arrow. */
const textLink =
  'group/link inline-flex min-h-11 items-center gap-1.5 font-sans text-base font-bold text-link underline decoration-2 underline-offset-[0.2em] hover:decoration-[3px]'
const arrow = 'size-[1em] shrink-0 transition-transform duration-180 group-hover/link:translate-x-1 group-active/link:translate-x-1.5'

/** What a man needs before he decides, as rows between lines; the fee stands with the registration. */
const factsOf = (hours: string, where: string) => [
  { label: 'Zeit', value: hours || 'Abends', href: '', linkLabel: '', lgOnly: !!hours },
  ...(where
    ? [
        {
          label: 'Ort',
          value: where,
          lgOnly: true,
          href: '#anfahrt',
          linkLabel: 'Adresse und Anfahrt',
        },
      ]
    : []),
  {
    label: 'Ablauf',
    value: 'Am Anfang und am Ende sprechen wir reihum.',
    lgOnly: false,
    href: '#ueber-den-abend',
    linkLabel: 'Was dich erwartet',
  },
]

/**
 * A title as its lead and its last word, which pages set in the accent, the way an
 * `<em>` does in the home opening ("Männerkreis in" / "Straubing"). A one-word title
 * has no accent. Content never decides layout: every title is set the same way.
 */
export const accentLastWord = (title: string): { lead: string; accent: string } => {
  const text = title.trim()
  const at = text.lastIndexOf(' ')

  return at < 0 ? { lead: text, accent: '' } : { lead: text.slice(0, at), accent: text.slice(at + 1) }
}

export default function EventIntro({ event, children }: Props) {
  const view = eventView(event, 'Dieser Abend', false)
  const dateLabel = view.title.join(' ')
  const hours = formatTimeRange(event.start_time, event.end_time)
  /** This evening's circle: every registration sits at the fire (none once it is past). */
  const seats = event.is_past ? null : { total: event.max_participants, taken: event.max_participants - event.available_spots }
  const title = accentLastWord(event.title)
  const where = [event.location || event.street, event.city].filter(Boolean).join(', ')
  const facts = factsOf(hours, where)

  return (
    <>
      {/* The opening arrives once on load (global.css, "The opening"); once the title has scrolled under the bar, the dock
          shows it (EventDock). */}
      <section
        data-opening
        aria-labelledby="event-title"
        class={cx(
          '@container relative isolate overflow-clip pt-[calc(var(--spacing-header)+1.25rem)] pb-band lg:pt-[calc(var(--spacing-header)+2.75rem)]',
          seats && 'lg:pb-[19vw]',
        )}
      >
        {/* From `lg` the evening's circle is the backdrop of the opening: its sky reaches up behind the title. */}
        {seats && (
          <div class="absolute inset-x-0 bottom-0 -z-10 max-lg:hidden">
            <FireCircle sparks seats={seats} sky={600} moon={{ x: 790, y: 120 }} class="aspect-[1440/1120]" />
          </div>
        )}
        <Container>
          {/* From `lg` the date and the title stand beside the registration, which starts at the
              top of the page; on phones the registration follows the title, then the facts. */}
          <div class="grid items-start gap-x-grid gap-y-8 pt-4 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-y-12 lg:pt-5">
            <div class="min-w-0 lg:col-span-7">
              {/* The date is what tells one evening from the next, so it stands at a heading's size. */}
              <p data-enter class="flex flex-wrap items-baseline gap-x-4 gap-y-1 font-display text-sub font-extrabold text-fg">
                <time data-event-date datetime={view.datetime} class="relative z-31 print:opacity-100!">
                  {view.title.map((line) => (
                    <span class="max-sm:block">{line} </span>
                  ))}
                </time>
                {/* On phones the registration follows at once, so the hours stand here; from `lg` they are a row of the facts. */}
                {hours && <span class="font-sans text-base font-semibold text-fg-muted max-sm:basis-full lg:hidden">{hours}</span>}
              </p>
              {where && (
                <p class="mt-2 text-base text-fg lg:hidden">
                  <a href="#anfahrt" class="text-link underline decoration-2 underline-offset-[0.2em]">
                    {where}
                  </a>
                </p>
              )}
              <h1
                id="event-title"
                data-event-title
                data-enter
                aria-label={event.title}
                class={cx(
                  'relative z-31 mt-4 origin-top-left text-fg lg:mt-6 print:opacity-100!',
                  'max-w-[14ch] text-page wrap-anywhere hyphens-auto lg:text-[clamp(4rem,6.5vw,6.5rem)]',
                )}
              >
                <span>
                  {title.lead}
                  {title.accent && <span class="text-accent">{` ${title.accent}`}</span>}
                </span>
              </h1>
            </div>

            <div data-enter style="--enter-delay: 0.2s" class="min-w-0 max-lg:order-2 lg:col-span-6">
              <p class="max-w-[25em] text-lg">
                {event.is_past
                  ? 'Dieser Termin ist vorbei. Wenn du zum Männerkreis kommen möchtest, schau bei den nächsten Terminen.'
                  : 'Wir sitzen im Kreis. Du kannst mitbringen, was dich gerade beschäftigt, oder erst mal zuhören.'}
              </p>
              {event.is_past && (
                <Button href="/event" class="mt-6">
                  Aktuelle Termine ansehen
                </Button>
              )}
              <dl class="mt-8 grid border-b-2 border-line-bold lg:mt-12">
                {facts.map((fact) => (
                  <Fact label={fact.label} layout="row" wideOnly={fact.lgOnly} value={fact.value}>
                    {fact.href && (
                      <a href={fact.href} class={textLink}>
                        {fact.linkLabel}
                        <Icon name="arrow" class={arrow} />
                      </a>
                    )}
                  </Fact>
                ))}
              </dl>
              {!event.is_past && (
                <div class="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-10">
                  <CalendarButton event={event} />
                  <a href={`/event/${event.slug}/flyer.pdf`} data-umami-event="flyer-download" class={textLink}>
                    Flyer als PDF
                    <Icon name="arrow" class={arrow} />
                  </a>
                </div>
              )}
            </div>

            <div
              data-enter
              style="--enter-delay: 0.32s"
              class="min-w-0 max-lg:order-1 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1 lg:-mt-[calc(4rem+1px)] lg:self-start"
            >
              {children}
            </div>
          </div>
        </Container>
      </section>

      {/* Below `lg` the circle follows the opening as a band. */}
      {seats && (
        <div class="surface-alt lg:hidden">
          <FireCircle sparks seats={seats} class="h-[50vh] max-h-136 min-h-64" />
        </div>
      )}

      <EventDock title={title} day={eventDay(event.event_date)} dateLabel={dateLabel} hours={hours} />
    </>
  )
}
