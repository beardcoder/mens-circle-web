import site from '@data/site.json'
import type { EventDTO } from '@lib/event'
import { fullAddress } from '@lib/format'
import { formatDateLong, formatTimeRange } from '@lib/time'
import { link } from '@lib/ui'

import FireCircle from '@components/site/brand/FireCircle'
import PrintButton from '@components/site/PrintButton'

type FlyerEvent = Pick<EventDTO, 'slug' | 'title' | 'event_date' | 'start_time' | 'end_time' | 'location' | 'street' | 'postal_code' | 'city'>

const PROMISES = ['Auf Spendenbasis', 'Ohne Vorerfahrung', 'Zuhören reicht']

export default function Flyer({ event, siteUrl }: { event: FlyerEvent; siteUrl: URL }) {
  const date = formatDateLong(event.event_date)
  const dateSize = Math.min(7.4, 214 / date.length)

  return (
    <>
      <div class="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-4 px-gutter py-6 print:hidden">
        <a href={`/event/${event.slug}`} class={link}>
          Zurück zum Termin
        </a>
        <PrintButton />
      </div>
      <div class="px-gutter print:p-0">
        <article class="@container isolate mx-auto aspect-[210/297] w-full max-w-[210mm] overflow-hidden bg-surface text-fg [page:flyer] [print-color-adjust:exact] print:aspect-auto print:h-screen print:w-screen print:max-w-none">
          <div class="flex h-full flex-col">
            <header class="mx-[7cqw] flex items-baseline justify-between border-b-[0.34cqw] border-fg pt-[5.5cqw] pb-[1.8cqw]">
              <span class="font-display text-[2.9cqw] leading-none font-extrabold">{site.siteName}</span>
              <span class="text-[1.7cqw] text-fg-muted">Raum Straubing</span>
            </header>
            <p class="mx-[7cqw] mt-[3.2cqw] font-display text-[12.8cqw] leading-[0.98] font-extrabold uppercase">
              Einer redet.
              <br />
              Die anderen
              <br />
              hören zu.
            </p>
            <div class="relative h-[42cqw] shrink-0">
              <FireCircle still class="absolute inset-x-0 bottom-0 -z-10 aspect-[1000/1020]" />
            </div>
            <div class="surface-dark px-[7cqw] pt-[2cqw] pb-[3.4cqw]">
              <p class="truncate text-[1.85cqw] font-bold text-link">{event.title}</p>
              <p
                class="mt-[0.6cqw] font-display text-[length:var(--date-size)] leading-[1.05] font-extrabold whitespace-nowrap"
                style={`--date-size:${dateSize}cqw`}
              >
                {date}
              </p>
              <p class="font-display text-[5cqw] leading-[1.1] font-extrabold">{formatTimeRange(event.start_time, event.end_time)}</p>
              <p class="mt-[1.4cqw] truncate text-[2.1cqw] font-bold">{event.location}</p>
              <p class="truncate text-[2.1cqw] text-fg-muted">{fullAddress(event)}</p>
            </div>
            <ul class="mx-[7cqw] mt-[2.6cqw] flex flex-wrap gap-x-[3.4cqw] font-display text-[3.2cqw] font-extrabold">
              {PROMISES.map((promise) => (
                <li class="flex items-center gap-[1.6cqw]">
                  <span aria-hidden="true" class="size-[1.2cqw] rotate-45 bg-accent" />
                  {promise}
                </li>
              ))}
            </ul>
            <footer class="mx-[7cqw] mt-auto mb-[3.6cqw] flex justify-between gap-[4cqw] border-t-[0.34cqw] border-fg pt-[1.6cqw]">
              <p class="text-[1.7cqw] text-fg-muted">
                Anmeldung
                <span class="block text-[2.35cqw] font-bold text-fg">
                  {siteUrl.host}/event/{event.slug}
                </span>
              </p>
              <p class="text-right text-[1.7cqw] text-fg-muted">
                Fragen
                <span class="block text-[2.35cqw] font-bold text-fg">{site.contactEmail}</span>
              </p>
            </footer>
          </div>
        </article>
      </div>
    </>
  )
}
