/**
 * `/newsletter`: where the form for the dates by mail posts (`newsletter.subscribe`).
 * With JavaScript the form answers in place (JSON); without, this page says what came
 * of it, and after a refusal shows the form again. A plain visit goes to the form on
 * `/event`.
 */
import site from '@data/site.json'

import Container from '@components/shared/Container'
import NewsletterForm from '@components/site/forms/NewsletterForm'
import PageIntro from '@components/site/PageIntro'
import Button from '@components/site/ui/Button'
import SiteLayout from '@layouts/SiteLayout'

import { page, redirect } from '../http/route'

export default page({
  actions: ['newsletter.subscribe'],

  view(ctx) {
    const posted = ctx.form?.action === 'newsletter.subscribe' ? ctx.form : undefined

    if (!posted) return redirect('/event#benachrichtigung')

    // A refused address names what is wrong with it; anything else says it in its own words.
    const title = posted.ok ? 'Fast geschafft' : 'Das hat nicht geklappt'
    const lead = posted.ok ? posted.message : (posted.fields.email ?? Object.values(posted.fields)[0] ?? posted.error)
    const intro = { eyebrow: 'Neue Termine per E-Mail', title, titleId: 'newsletter-title', lead }

    return (
      <SiteLayout title={`${title} – ${site.siteName}`} robots="noindex, nofollow">
        {posted.ok ? (
          <>
            <PageIntro {...intro}>
              <Button href="/event" variant="secondary" size="lg" class="max-sm:w-full">
                Termine ansehen
              </Button>
            </PageIntro>
            <div class="pb-section"></div>
          </>
        ) : (
          <>
            <PageIntro {...intro} />
            <Container class="py-section">
              <NewsletterForm id="newsletter-page" context={{ location: 'newsletter-page' }} />
            </Container>
          </>
        )}
      </SiteLayout>
    )
  },
})
