import { currentPage } from '@lib/page'
import { button, label } from '@lib/ui'

interface Props {
  failed: boolean
}

export default function EventAvailability({ failed }: Props) {
  return (
    <div class="grid content-start justify-items-start gap-4">
      <p class={label}>Nächster Termin</p>
      <p class="font-display text-sub font-extrabold text-fg">
        {failed ? 'Die Termine konnten gerade nicht geladen werden.' : 'Der nächste Termin steht noch aus.'}
      </p>
      <p class="text-base text-fg-muted">
        {failed
          ? 'Lade die Seite neu oder schau später noch einmal vorbei.'
          : 'Sobald der Termin feststeht, trage ich ihn hier ein. Du kannst dir auch eine E-Mail schicken lassen.'}
      </p>
      <a class={button({ variant: 'secondary' })} href={failed ? currentPage().url.pathname : '/event#benachrichtigung'}>
        {failed ? 'Seite neu laden' : 'Termine per E-Mail erhalten'}
      </a>
    </div>
  )
}
