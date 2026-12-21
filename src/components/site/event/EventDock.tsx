/**
 * The evening's title and date under the bar once the title has scrolled away, a client
 * component. Where the browser has scroll-driven animations the title's view timeline
 * moves it (global.css, "Motion: scroll"): it slides in as the title leaves and out as
 * it returns, with no script. Elsewhere, and under reduced motion, one observer on the
 * title (`data-event-title`) sets `data-visible` and CSS shows or hides it; the same
 * threshold shows the date in the phone's bar (`data-event-visible` on the header). No
 * layout reads, no copies. A visual continuation of the heading, never a second heading
 * or focus target; hidden without the script.
 */
import { useEffect, useState } from 'hono/jsx'

import Container from '@components/shared/Container'
import { inBrowser, island } from '@components/shared/island'

interface Props {
  /** The title as its lead and its last word in the accent. */
  title: { lead: string; accent: string }
  /** The Berlin calendar day (`datetime`), the intro's date line and hours, word for word. */
  day: string
  dateLabel: string
  hours: string
}

function EventDock({ title, day, dateLabel, hours }: Props) {
  const [passed, setPassed] = useState(false)

  useEffect(() => {
    const heading = document.querySelector('[data-event-title]')
    const header = document.getElementById('header')

    if (!heading) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return

        const gone = !entry.isIntersecting && entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0)

        header?.toggleAttribute('data-event-visible', gone)
        setPassed(gone)
      },
      { rootMargin: '-72px 0px 0px 0px' },
    )

    observer.observe(heading)

    return () => observer.disconnect()
  }, [])

  return (
    <div
      data-event-dock
      data-visible={passed || undefined}
      hidden={!inBrowser}
      aria-hidden="true"
      class="pointer-events-none fixed inset-x-0 top-header z-30 -translate-y-2 overflow-clip text-fg opacity-0 transition-[opacity,translate] duration-300 ease-out max-lg:hidden print:hidden data-visible:translate-y-0 data-visible:opacity-100 motion-reduce:transition-none"
    >
      <div class="absolute inset-0 border-b-2 border-line-bold bg-ground"></div>
      <Container class="relative flex min-h-14 items-center justify-between gap-4 py-2">
        <p class="min-w-0 truncate font-display text-sub leading-none font-extrabold">
          <span>
            {title.lead}
            {title.accent && <span class="text-accent">{` ${title.accent}`}</span>}
          </span>
        </p>
        <p class="shrink-0 text-right text-xs leading-snug sm:text-sm">
          <time datetime={day} class="inline-block text-fg">
            {dateLabel}
          </time>
          {hours && <span class="mt-0.5 block text-fg-muted sm:mt-0 sm:ml-5 sm:inline-block">{hours}</span>}
        </p>
      </Container>
    </div>
  )
}

export default island('EventDock', EventDock)
