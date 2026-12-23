import type { Child, PropsWithChildren } from 'hono/jsx'
import { button, cx, link } from '@lib/ui'

import Container from '@components/shared/Container'
import BreathPacer from '@components/site/brand/BreathPacer'
import FireCircle from '@components/site/brand/FireCircle'

interface Props extends PropsWithChildren {
  title: Child
  primary: { href: string; label: string }
  secondary: { href: string; label: string }
  breathLink: string
}

const breathLabel = 'Eine Atemübung zum Ausprobieren'

export default function Hero({ title, primary, secondary, breathLink, children }: Props) {
  return (
    <section
      data-opening
      aria-labelledby="hero-title"
      class="relative isolate overflow-clip pt-[calc(var(--spacing-header)+3rem)] md:pt-[calc(var(--spacing-header)+5rem)] lg:pb-[19vw]"
    >
      <div class="absolute inset-x-0 bottom-0 -z-10 max-lg:hidden">
        <FireCircle sky={600} moon={{ x: 700, y: 110 }} class="aspect-[1440/1120]" />
      </div>
      <Container>
        <div class="grid items-center gap-x-grid gap-y-8 lg:grid-cols-12">
          <h1 id="hero-title" data-enter class="text-hero font-black uppercase lg:col-span-7">
            {title}
          </h1>
          <div data-enter style="--enter-delay: 0.3s" class="hidden lg:col-span-5 lg:block">
            <BreathPacer class="max-w-xl" />
            <p class="mt-4 text-center">
              <a class={cx(link, 'font-bold')} href={breathLink}>
                {breathLabel}
              </a>
            </p>
          </div>
        </div>
        <div data-enter style="--enter-delay: 0.15s" class="mt-8 grid gap-8 md:mt-12 md:grid-cols-12">
          <p class="text-lg md:col-span-6">{children}</p>
          <div class="flex flex-wrap content-start gap-3 md:col-span-6 md:justify-end">
            <a class={button({ size: 'lg' })} href={primary.href} data-umami-event="cta-click" data-umami-event-location="home-hero">
              {primary.label}
            </a>
            <a class={button({ variant: 'secondary', size: 'lg' })} href={secondary.href}>
              {secondary.label}
            </a>
          </div>
        </div>
        <div class="mt-10 flex items-center gap-5 lg:hidden">
          <div class="w-28 flex-none">
            <BreathPacer />
          </div>
          <a class={cx(link, 'font-bold')} href={breathLink}>
            {breathLabel}
          </a>
        </div>
      </Container>
      <FireCircle class="-mt-6 h-[40vh] max-h-136 min-h-64 md:mt-6 md:h-[58vh] lg:hidden" />
    </section>
  )
}
