/** Every unknown path (status 404, set by the server): where the visitor can go instead. */
import site from '@data/site.json'
import { link } from '@lib/ui'

import PageIntro from '@components/site/PageIntro'
import Button from '@components/site/ui/Button'
import SiteLayout from '@layouts/SiteLayout'

import { page } from '../http/route'

export default page({
  view: () => (
    <SiteLayout title={`Seite nicht gefunden – ${site.siteName}`} robots="noindex, nofollow">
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
    </SiteLayout>
  ),
})
