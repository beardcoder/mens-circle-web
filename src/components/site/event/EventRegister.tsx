import { type EventDTO, splitFee } from '@lib/event'
import { button, cx } from '@lib/ui'

import SeatBar, { freeSeatLabel } from '@components/shared/SeatBar'
import EventSignUp from '@components/site/event/EventSignUp'

interface Props {
  event: EventDTO
}

const PANEL =
  'surface-dark min-w-0 lg:scroll-mt-14 scheme-dark p-panel max-lg:-mx-gutter max-lg:px-gutter lg:pt-[calc(var(--spacing-panel)+4rem)] lg:-mr-[max(var(--spacing-gutter),calc((100cqw-80rem)/2))] lg:pr-[max(var(--spacing-gutter),calc((100cqw-80rem)/2))]'

export default function EventRegister({ event }: Props) {
  const seats = { total: event.max_participants, free: event.available_spots }

  return (
    <div id="anmeldung" class={PANEL}>
      {event.is_past ? (
        <>
          <h2 id="anmeldung-title" class="text-sub text-fg">
            Dieser Termin ist vorbei
          </h2>
          <a class={cx(button(), 'mt-6')} href="/event#benachrichtigung">
            Termine per E-Mail erhalten
          </a>
        </>
      ) : event.is_full ? (
        <>
          <h2 id="anmeldung-title" class="text-sub text-fg">
            Anmeldung zum Männerkreis
          </h2>
          <SeatBar class="mt-5" seats={seats} text={freeSeatLabel(0)} />
          <a class={cx(button(), 'mt-6')} href="/event">
            Andere Termine ansehen
          </a>
        </>
      ) : (
        <EventSignUp event={event.id} seats={seats} contribution={splitFee(event.cost_basis)} />
      )}
    </div>
  )
}
