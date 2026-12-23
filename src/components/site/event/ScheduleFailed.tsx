import { currentPage } from '@lib/page'
import { button } from '@lib/ui'

export default function ScheduleFailed() {
  return (
    <div class="grid content-start justify-items-start gap-4">
      <p class="font-display text-sub font-extrabold text-fg">Die Termine konnten gerade nicht geladen werden.</p>
      <p class="text-fg-muted">Lade die Seite neu oder schau später noch einmal vorbei.</p>
      <a class={button({ variant: 'secondary' })} href={currentPage().url.pathname}>
        Seite neu laden
      </a>
    </div>
  )
}
