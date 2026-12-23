import { useEffect, useState } from 'hono/jsx'

import Container from '@components/shared/Container'
import { inBrowser, island } from '@components/shared/island'

interface Props {
  title: { lead: string; accent: string }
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
