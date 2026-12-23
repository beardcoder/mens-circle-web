/**
 * `/teile-deine-erfahrung`: the form for a few sentences about an evening. It posts to
 * `/api/stimme`, which stores them until the host publishes them.
 */
import site from '@data/site.json'
import { breadcrumbSchema } from '@lib/event-seo'

import Container from '@components/shared/Container'
import TestimonialForm from '@components/site/forms/TestimonialForm'
import PageIntro from '@components/site/PageIntro'
import { currentPage } from '@lib/page'
import type { SitePageProps } from '@layouts/SiteLayout'

export const metadata = (): SitePageProps => ({
  title: `Erfahrung teilen | ${site.siteName}`,
  description: 'Du warst beim Männerkreis im Raum Straubing? Schreib ein paar Sätze darüber, wie du den Abend erlebt hast. Die Namensangabe ist freiwillig.',
  schemas: [breadcrumbSchema(currentPage().site, [['Erfahrung teilen', new URL('/teile-deine-erfahrung', currentPage().site).href]])],
})

export default function ShareExperience() {
  return (
    <>
      <PageIntro
        title="Erfahrung aus dem Männerkreis teilen"
        lead={
          <>
            Wenn du schon bei einem Treffen warst, schreib mir, wie du den Abend erlebt hast. Ein paar Sätze reichen und helfen Männern, die zum ersten Mal
            kommen möchten.
          </>
        }
      />

      {/* One column of a readable width: the notes stand at the form, not beside it. */}
      <section aria-labelledby="teilen-title" class="py-section">
        <Container>
          <div class="max-w-form">
            <h2 id="teilen-title" class="text-sub text-fg">
              Wie ich deinen Text veröffentliche
            </h2>
            <p class="mt-3 text-md text-fg-soft">
              Ich lese deinen Text, bevor ich ihn auf die Website stelle. Wenn ich ihn veröffentliche, bleibt er so, wie du ihn geschrieben hast. Du kannst
              einen Namen angeben oder das Namensfeld frei lassen.
            </p>
            <TestimonialForm class="mt-8" />
          </div>
        </Container>
      </section>
    </>
  )
}
