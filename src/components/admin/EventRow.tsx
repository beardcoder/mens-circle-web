import type { EventRecord } from '@lib/event'
import { formatDateLong, formatTimeRange } from '@lib/time'
import { rowDisc } from '@lib/ui'

import Icon from '@components/shared/Icon'

/** One evening in the back office's lists: a whole row as the link to its page. */
interface Props {
  event: EventRecord
}

export default function EventRow({ event }: Props) {
  const state = !event.is_published ? 'Entwurf' : event.is_past ? '' : event.is_full ? 'Ausgebucht' : ''

  return (
    <li class="border-b border-line-strong">
      <a href={`/admin/termine/${event.id}`} class="group/row grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-4">
        <span class="min-w-0">
          <span class="block font-display text-xl font-extrabold text-fg">{formatDateLong(event.event_date)}</span>
          <span class="mt-1 block text-base text-fg-muted">
            {[formatTimeRange(event.start_time, event.end_time), event.city || event.location, event.title].filter(Boolean).join(' · ')}
          </span>
          <span class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-bold text-fg">
            <span class="tabular-nums">
              {event.seats_taken} von {event.max_participants} Plätzen belegt
            </span>
            {state && <span class="border-2 border-line-bold px-2 text-sm">{state}</span>}
          </span>
        </span>
        <span aria-hidden="true" class={rowDisc}>
          <Icon name="arrow" class="size-4" />
        </span>
      </a>
    </li>
  )
}
