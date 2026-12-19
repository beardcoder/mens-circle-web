import type { PublicEvents } from '@features/events/event'
import { currentPage } from '@lib/jsx'
import { button, label } from '@lib/ui'

/**
 * Where a list of dates would stand but none can be shown: none is planned yet
 * (`data` empty), or the read failed (`null`), which never reads as "no date planned".
 */
interface Props {
  data: PublicEvents | null
}

export default function EventAvailability({ data }: Props) {
  return (
    <div class="grid content-start justify-items-start gap-4">
      <p class={label}>Nächster Termin</p>
      <p class="font-display text-sub font-extrabold text-fg">
        {data ? 'Der nächste Termin steht noch aus.' : 'Die Termine konnten gerade nicht geladen werden.'}
      </p>
      <p class="text-base text-fg-muted">
        {data
          ? 'Sobald der Termin feststeht, trage ich ihn hier ein. Du kannst dir auch eine E-Mail schicken lassen.'
          : 'Lade die Seite neu oder schau später noch einmal vorbei.'}
      </p>
      <a class={button({ variant: 'secondary' })} href={data ? '/event#benachrichtigung' : currentPage().url.pathname}>
        {data ? 'Termine per E-Mail erhalten' : 'Seite neu laden'}
      </a>
    </div>
  )
}
