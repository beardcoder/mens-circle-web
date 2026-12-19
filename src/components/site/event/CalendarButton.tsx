import type { EventDTO } from '@features/events/event'
import { calendarEventFrom, googleCalendarUrl } from '@features/events/ics'
import { currentPage } from '@lib/jsx'

import Button from '@components/site/ui/Button'

import { Close } from '../../../icons'

interface Props {
  event: EventDTO
}

/** "In Kalender speichern": a secondary button that opens a native popover with the two ways into a calendar. */
export default function CalendarButton({ event }: Props) {
  const calendarEvent = calendarEventFrom(event, currentPage().site)
  const googleHref = googleCalendarUrl(calendarEvent)
  // A real URL, not a data: link: iOS Safari opens text/calendar from a URL in the
  // Calendar app, but does nothing with a data: link or the download attribute.
  const icsHref = `/api/public/events/${encodeURIComponent(event.slug)}/ics`

  if (!googleHref) return null

  return (
    <>
      <Button variant="secondary" size="lg" popovertarget="calendar-modal" data-umami-event="calendar-open" class="max-sm:w-full">
        In Kalender speichern
      </Button>

      {/* The popover is the card: centred in the top layer. */}
      <div
        id="calendar-modal"
        popover=""
        aria-labelledby="calendar-modal-title"
        class="fixed inset-0 m-auto max-h-[calc(100dvh-3rem)] w-[min(380px,calc(100vw-2.5rem))] border-2 border-line-bold bg-surface p-0 text-fg scale-[0.97] opacity-0 transition-[opacity,scale,overlay,display] transition-discrete duration-200 ease-out backdrop:bg-transparent backdrop:transition-[background-color,overlay,display] backdrop:transition-discrete backdrop:duration-200 open:scale-100 open:opacity-100 open:backdrop:bg-overlay starting:open:scale-[0.97] starting:open:opacity-0 starting:open:backdrop:bg-transparent motion-reduce:scale-100 motion-reduce:starting:open:scale-100"
      >
        <div class="relative p-card">
          <button
            type="button"
            aria-label="Schließen"
            popovertarget="calendar-modal"
            popovertargetaction="hide"
            class="absolute top-2 right-2 grid size-11 place-items-center text-fg-muted transition-colors duration-180 hover:bg-fg/6 hover:text-fg"
          >
            <Close aria-hidden="true" class="size-5" />
          </button>

          <h2 id="calendar-modal-title" class="pr-10 text-sub text-fg">
            In Kalender speichern
          </h2>
          <p class="mt-2 mb-6 text-base text-fg-soft">In welchen Kalender möchtest du den Termin eintragen?</p>
          <div class="grid gap-3">
            <Button href={googleHref} variant="secondary" target="_blank" rel="noopener" data-umami-event="calendar-download-google">
              Google Calendar
            </Button>
            <Button href={icsHref} variant="secondary" data-umami-event="calendar-download-ics">
              Apple Kalender, Outlook (.ics)
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}
