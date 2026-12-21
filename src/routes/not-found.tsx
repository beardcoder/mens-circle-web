/** Every unknown path (`app.notFound`, status 404): where the visitor can go instead. */
import type { NotFoundHandler } from 'hono'

import site from '@data/site.json'
import type { AppEnv } from '@lib/page'
import { link } from '@lib/ui'

import PageIntro from '@components/site/PageIntro'
import Button from '@components/site/ui/Button'

const notFound: NotFoundHandler<AppEnv> = (c) => {
  c.status(404)

  return c.render(
    <>
      <PageIntro
        eyebrow="Fehler 404"
        title="Seite nicht gefunden"
        titleId="error-title"
        lead={
          <>
            Unter dieser Adresse gibt es keine Seite.
            {site.contactEmail && (
              <>
                {' '}
                <a class={link} href={`mailto:${site.contactEmail}`}>
                  Schreib mir, wenn du einem Link gefolgt bist.
                </a>
              </>
            )}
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
    </>,
    { title: `Seite nicht gefunden – ${site.siteName}`, robots: 'noindex, nofollow' },
  )
}

export default notFound
