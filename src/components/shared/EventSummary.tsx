import type { SummaryView } from '@features/events/event'
import { cx } from '@lib/jsx'
import { button, label } from '@lib/ui'

import SeatBar from '@components/shared/SeatBar'

interface Props {
  view: SummaryView
  showAction?: boolean
  location?: string
}

export default function EventSummary({ view, showAction = true, location }: Props) {
  /** With seats to show, the seats become the bar; a past evening keeps them in words. */
  const rows = [
    { label: 'Zeit', value: view.facts.time },
    { label: 'Ort', value: view.facts.place },
    { label: 'Beitrag', value: view.facts.fee },
    ...(view.seats ? [] : [{ label: 'Plätze', value: view.facts.seats }]),
  ]

  // Open on its ground, no card: the date, the facts as small columns, the seat bar
  // (how full the circle is) and the fitting action.
  return (
    <div data-summary data-state={view.state} class="@container grid grid-cols-[minmax(0,1fr)] content-start">
      <p class={label}>{view.kicker}</p>
      <p class="mt-2 min-w-0 font-display text-sub font-extrabold text-fg">
        <time datetime={view.datetime}>
          {view.title.map((line) => (
            <span class="block text-balance">{line}</span>
          ))}
        </time>
      </p>
      <dl class="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 @md:grid-cols-3">
        {rows.map((row) => (
          <div class="grid min-w-0 content-start gap-1 border-t-4 border-line-bold pt-3">
            <dt class="text-sm text-fg-muted">{row.label}</dt>
            <dd class="font-display text-xl font-extrabold text-fg wrap-anywhere">{row.value}</dd>
          </div>
        ))}
      </dl>
      {view.seats && <SeatBar seats={view.seats} text={view.facts.seats} class="mt-6" />}
      {showAction && view.action && (
        <a
          href={view.action.href}
          class={cx(button({ variant: view.state === 'full' ? 'secondary' : 'primary', size: 'lg' }), 'mt-8 w-fit max-sm:w-full')}
          data-umami-event="cta-click"
          data-umami-event-location={location}
          data-umami-event-state={view.state}
        >
          {view.action.label}
        </a>
      )}
    </div>
  )
}
