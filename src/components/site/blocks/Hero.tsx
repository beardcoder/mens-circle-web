import type { Child, PropsWithChildren } from 'hono/jsx'
import { button } from '@lib/ui'

import Container from '@components/shared/Container'
import FireCircle from '@components/site/brand/FireCircle'

interface Props extends PropsWithChildren {
  title: Child
  primary: { href: string; label: string }
  secondary: { href: string; label: string }
}

export default function Hero({ title, primary, secondary, children }: Props) {
  return (
    <section
      data-opening
      aria-labelledby="hero-title"
      class="relative isolate overflow-clip pt-[calc(var(--spacing-header)+2rem)] pb-land md:pt-[calc(var(--spacing-header)+3rem)]"
    >
      <FireCircle class="absolute inset-x-0 bottom-0 -z-10" />
      <Container>
        <div class="@container">
          <h1 id="hero-title" data-enter class="text-hero font-black whitespace-nowrap uppercase lg:text-hero-wide">
            {title}
          </h1>
        </div>
        <div data-enter style="--enter-delay: 0.15s" class="mt-6 grid gap-7 md:mt-8 lg:grid-cols-12 lg:gap-x-grid">
          <p class="max-w-[34ch] text-lg lg:col-span-5">{children}</p>
          <div class="flex flex-wrap content-start gap-3 lg:col-span-6 lg:col-start-7 lg:justify-end">
            <a class={button({ size: 'lg' })} href={primary.href} data-umami-event="cta-click" data-umami-event-location="home-hero">
              {primary.label}
            </a>
            <a class={button({ variant: 'secondary', size: 'lg' })} href={secondary.href}>
              {secondary.label}
            </a>
          </div>
        </div>
      </Container>
    </section>
  )
}
