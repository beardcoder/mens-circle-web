import type { PublicEvent } from '@lib/event'
import { button, cx } from '@lib/ui'

import SeatBar, { freeSeatLabel } from '@components/shared/SeatBar'
import EventSignUp from '@components/site/event/EventSignUp'

/**
 * The registration panel: for an open evening the sign-up (EventSignUp, a client
 * component); a past or full evening takes no sign-ups and points on.
 */
interface Props {
  event: PublicEvent
  contribution: { main: string; note: string }
}

// Open, a ground and not a box: below lg a dark band from edge to edge; beside the intro it runs
// from under the bar to the opening's foot and out to the window's right edge (EventIntro lets it
// out of the grid; the section is the container that 100cqw measures).
const PANEL =
  'surface-dark min-w-0 lg:scroll-mt-14 scheme-dark p-panel max-lg:-mx-gutter max-lg:px-gutter lg:pt-[calc(var(--spacing-panel)+4rem)] lg:-mr-[max(var(--spacing-gutter),calc((100cqw-80rem)/2))] lg:pr-[max(var(--spacing-gutter),calc((100cqw-80rem)/2))]'

export default function EventRegister({ event, contribution }: Props) {
  const full = event.view.state === 'full'
  return (
    <div id="anmeldung" class={PANEL}>
      {event.isPast ? (
        <>
          <h2 id="anmeldung-title" class="text-sub text-fg">
            Dieser Termin ist vorbei
          </h2>
          <a class={cx(button(), 'mt-6')} href="/event#benachrichtigung">
            Termine per E-Mail erhalten
          </a>
        </>
      ) : full ? (
        <>
          <h2 id="anmeldung-title" class="text-sub text-fg">
            Anmeldung zum Männerkreis
          </h2>
          <SeatBar class="mt-5" seats={event.view.seats} text={freeSeatLabel(0)} />
          <a class={cx(button(), 'mt-6')} href="/event">
            Andere Termine ansehen
          </a>
        </>
      ) : (
        <EventSignUp event={event.id} seats={event.view.seats} free={event.availableSpots} contribution={contribution} />
      )}
    </div>
  )
}
