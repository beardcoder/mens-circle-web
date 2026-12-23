import type { Child, PropsWithChildren } from 'hono/jsx'

import Container from '@components/shared/Container'
import Rings from '@components/site/brand/Rings'

interface Props extends PropsWithChildren {
  eyebrow?: string
  title: string
  lead?: Child
}

export default function PageIntro({ eyebrow, title, lead, children }: Props) {
  const words = title.trim().split(/[ \t\n\r]+/)

  return (
    <section
      data-opening
      aria-labelledby="page-title"
      class="on-scene relative isolate overflow-clip border-b-4 border-line-bold pt-[calc(var(--spacing-header)+3rem)] pb-12 md:pt-[calc(var(--spacing-header)+5rem)] md:pb-20"
    >
      <Rings class="absolute -right-[50vw] bottom-0 -z-10 w-[130vw] translate-y-1/2 md:-right-[22vw] md:w-[86vw]" />
      <Container class="grid justify-items-start">
        {eyebrow && (
          <p data-enter class="mb-3 font-sans text-base font-semibold text-fg-muted">
            {eyebrow}
          </p>
        )}
        <h1 id="page-title" data-enter="words" class="max-w-[14ch] text-page wrap-anywhere hyphens-auto">
          {words.map((word, i) => (
            <>
              {i > 0 && ' '}
              <span data-word class="inline-block" style={`--i: ${i}`}>
                {word}
              </span>
            </>
          ))}
        </h1>
        {lead !== undefined && (
          <div data-enter style="--enter-delay: 0.08s" class="mt-8 max-w-[52ch] text-lg">
            {lead}
          </div>
        )}
        {children !== undefined && (
          <div data-enter style="--enter-delay: 0.16s" class="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            {children}
          </div>
        )}
      </Container>
    </section>
  )
}
