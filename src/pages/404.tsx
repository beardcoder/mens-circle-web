/** Every unknown path (`app.notFound`, status 404): where the visitor can go instead. */
import site from '@data/site.json'
import type { PageContext } from '@lib/page'
import { link } from '@lib/ui'

import PageIntro from '@components/site/PageIntro'
import Button from '@components/site/ui/Button'
import type { SitePageProps } from '@layouts/SiteLayout'

export const load = (c: PageContext) => {
  c.status(404)
}

export const metadata: SitePageProps = { title: `Seite nicht gefunden – ${site.siteName}`, robots: 'noindex, nofollow' }

export default function NotFound() {
  return (
    <>
      <PageIntro
        eyebrow="Fehler 404"
        title="Seite nicht gefunden"
        lead={
          <>
            Unter dieser Adresse gibt es keine Seite.{' '}
            <a class={link} href={`mailto:${site.contactEmail}`}>
              Schreib mir, wenn du einem Link gefolgt bist.
            </a>
          </>
        }
      >
        <Button href="/" size="lg" class="max-sm:w-full">
          Zur Startseite
        </Button>
        <Button href="/event" variant="secondary" size="lg" class="max-sm:w-full">
          Termine
        </Button>
      </PageIntro>
      <div class="pb-section"></div>
    </>
  )
}
