import Container from '@components/shared/Container'
import FireCircle from '@components/site/brand/FireCircle'
import NewsletterForm from '@components/site/forms/NewsletterForm'
import WhatsAppGroup from '@components/site/WhatsAppGroup'

/**
 * The last band: the fire without the men on the stone, then the dark ground with
 * the dates by mail and the WhatsApp group, running into the footer.
 */
interface Props {
  title: string
  text: string
  location: string
}

export default function Newsletter({ title, text, location }: Props) {
  return (
    <section id="benachrichtigung" aria-labelledby="newsletter-title" class="surface-alt">
      <FireCircle people={false} class="h-[28vh] max-h-72 min-h-44" />
      <div class="surface-dark">
        <Container class="grid gap-8 py-12 md:grid-cols-12 md:py-24">
          <h2 id="newsletter-title" data-reveal class="text-section md:col-span-6">
            {title}
          </h2>
          <div class="md:col-span-5 md:col-start-8">
            <p class="mb-6">{text}</p>
            <NewsletterForm context={{ location }} />
            <WhatsAppGroup />
          </div>
        </Container>
      </div>
    </section>
  )
}
