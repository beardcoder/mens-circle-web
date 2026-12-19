import type { PropsWithChildren } from '@kitajs/html'

/**
 * One FAQ item: a native `<details>`, so keyboard and screen readers work as
 * always. The answer opens and closes with a height transition on
 * `::details-content` where `interpolate-size` exists (global.css, "FAQ"); elsewhere,
 * and under reduced motion, it toggles at once.
 */
interface Props extends PropsWithChildren {
  question: string
}

export default function AccordionItem({ question, children }: Props) {
  return (
    <details itemprop="mainEntity" itemscope itemtype="https://schema.org/Question" data-accordion class="group/item border-b-2 border-line-bold">
      <summary
        class="group/row flex min-h-15 list-none items-center justify-between gap-6 py-4 text-left [&::-webkit-details-marker]:hidden"
        data-umami-event="faq-expand"
        data-umami-event-question={question.slice(0, 50)}
      >
        <span itemprop="name" class="font-sans text-xl font-bold text-pretty text-fg transition-colors duration-180">
          {question}
        </span>
        {/* A plus whose upright bar folds away into a minus when open. */}
        <span
          aria-hidden="true"
          class="shrink-0 font-display text-[2.25rem] leading-none font-extrabold text-accent transition-transform duration-180 group-open/item:rotate-45"
        >
          +
        </span>
      </summary>
      <div itemprop="acceptedAnswer" itemscope itemtype="https://schema.org/Answer">
        <div
          itemprop="text"
          class="max-w-[62ch] pr-10 pb-6 text-md text-fg [&_a]:text-link [&_a]:underline [&_a]:decoration-2 [&_a]:underline-offset-[0.2em] [&_a:hover]:decoration-[3px]"
        >
          {children}
        </div>
      </div>
    </details>
  )
}
