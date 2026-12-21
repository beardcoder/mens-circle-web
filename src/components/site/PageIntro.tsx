import type { Child, PropsWithChildren } from 'hono/jsx'

import Container from '@components/shared/Container'

/**
 * The opening of a sub-page, on the stone above a thick rule: label, title, lead
 * and any actions (children). A long word in the title hyphenates rather than
 * overflows. It arrives once on load (global.css, "The opening"): the title word by
 * word, each word a box with its index, so its lines break the same everywhere. It
 * splits on ordinary white space only, so a no-break space keeps a dash bound to its word.
 */
interface Props extends PropsWithChildren {
  eyebrow?: string
  title: string
  id?: string
  titleId?: string
  lead?: Child
}

export default function PageIntro({ eyebrow, title, id, titleId, lead, children }: Props) {
  const words = title.trim().split(/[ \t\n\r]+/)

  return (
    <section
      id={id}
      data-opening
      aria-labelledby={titleId}
      class="border-b-2 border-line-bold pt-[calc(var(--spacing-header)+3rem)] pb-12 md:pt-[calc(var(--spacing-header)+5rem)] md:pb-20"
    >
      <Container class="grid justify-items-start">
        {eyebrow && (
          <p data-enter class="mb-3 font-sans text-base font-semibold text-fg-muted">
            {eyebrow}
          </p>
        )}
        <h1 id={titleId} data-enter="words" class="max-w-[14ch] text-page wrap-anywhere hyphens-auto">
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
