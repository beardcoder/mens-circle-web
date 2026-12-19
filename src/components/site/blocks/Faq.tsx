import type { PropsWithChildren } from '@kitajs/html'
import site from '@data/site.json'
import { link } from '@lib/ui'

import Section from '@components/site/ui/Section'

type SectionProps = Parameters<typeof Section>[0]

interface Props extends PropsWithChildren {
  anchor: string
  title: string
  ground?: SectionProps['ground']
  cut?: SectionProps['cut']
}

/**
 * Questions people ask before they come: the title and the way to ask what is not
 * there on the left, the questions (`AccordionItem`) beside it.
 */
export default function Faq({ anchor, title, ground, cut, children }: Props) {
  return (
    <Section id={anchor} ground={ground} cut={cut} labelledby={`${anchor}-title`}>
      <div itemscope itemtype="https://schema.org/FAQPage" class="grid gap-10 md:grid-cols-12">
        <div class="md:col-span-5">
          <h2 id={`${anchor}-title`} data-reveal class="text-section">
            {title}
          </h2>
          {site.contactEmail && (
            <p class="mt-5 max-w-[34ch] text-fg-muted">
              Wenn deine Frage nicht dabei ist, schreib mir an{' '}
              <a class={link} href={`mailto:${site.contactEmail}`}>
                {site.contactEmail}
              </a>
              .
            </p>
          )}
        </div>
        {/* A thick rule over the first question; each item closes with its own rule. */}
        <div class="grid border-t-2 border-line-bold md:col-span-7">{children}</div>
      </div>
    </Section>
  )
}
