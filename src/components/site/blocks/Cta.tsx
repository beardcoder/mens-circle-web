import { button } from '@lib/ui'

import Container from '@components/shared/Container'
import FireCircle from '@components/site/brand/FireCircle'

/** A page's last word: the fire with its sparks on the stone, then one line and the one action on the dark ground. */
interface Props {
  title: string
  buttonLink: string
  buttonText: string
}

export default function Cta({ title, buttonLink, buttonText }: Props) {
  return (
    <>
      <div class="surface-alt">
        <FireCircle sparks class="h-[34vh] max-h-80 min-h-48" />
      </div>
      <section aria-labelledby="cta-title" class="surface-dark">
        <Container class="flex flex-wrap items-center justify-between gap-6 py-14">
          <h2 id="cta-title" class="text-section">
            {title}
          </h2>
          <a class={button({ size: 'lg' })} href={buttonLink} data-umami-event="cta-click" data-umami-event-location="cta-block">
            {buttonText}
          </a>
        </Container>
      </section>
    </>
  )
}
