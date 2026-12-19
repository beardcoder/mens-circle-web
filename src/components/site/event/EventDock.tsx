import type { EventDTO } from '@features/events/event'
import { eventDay } from '@lib/time'
import { accentLastWord } from '@lib/words'

import Container from '@components/shared/Container'

/** The evening's title and date under the bar once the title has scrolled away (`EventDock.client.ts`). */
interface Props {
  event: EventDTO
  /** The intro's date line and hours, word for word. */
  dateLabel: string
  hours: string
}

export default function EventDock({ event, dateLabel, hours }: Props) {
  const title = accentLastWord(event.title)

  // A visual continuation of the existing heading, never a second heading or focus target.
  return (
    <div
      data-event-dock
      hidden
      aria-hidden="true"
      class="pointer-events-none fixed inset-x-0 top-header z-30 -translate-y-2 overflow-clip text-fg opacity-0 transition-[opacity,translate] duration-300 ease-out max-lg:hidden print:hidden data-visible:translate-y-0 data-visible:opacity-100 motion-reduce:transition-none"
    >
      <div data-event-dock-ground class="absolute inset-0 border-b-2 border-line-bold bg-ground"></div>
      <Container class="relative flex min-h-14 items-center justify-between gap-4 py-2">
        <p data-event-dock-title class="min-w-0 truncate font-display text-sub leading-none font-extrabold">
          <span>
            {title.lead}
            {title.accent && <span class="text-accent">{` ${title.accent}`}</span>}
          </span>
        </p>
        <p class="shrink-0 text-right text-xs leading-snug sm:text-sm">
          <time data-event-dock-date datetime={eventDay(event.event_date)} class="inline-block text-fg">
            {dateLabel}
          </time>
          {hours && (
            <span data-event-dock-hours class="mt-0.5 block text-fg-muted sm:mt-0 sm:ml-5 sm:inline-block">
              {hours}
            </span>
          )}
        </p>
      </Container>
    </div>
  )
}
