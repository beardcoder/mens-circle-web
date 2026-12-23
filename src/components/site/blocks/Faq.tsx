import type { PropsWithChildren } from 'hono/jsx'
import site from '@data/site.json'
import { link } from '@lib/ui'

import Section from '@components/site/ui/Section'

interface Props extends PropsWithChildren {
  anchor: string
  title: string
}

export default function Faq({ anchor, title, children }: Props) {
  return (
    <Section id={anchor} ground="alt" cut="up" labelledby={`${anchor}-title`}>
      <div itemscope itemtype="https://schema.org/FAQPage" class="grid gap-10 md:grid-cols-12">
        <div class="md:col-span-5">
          <h2 id={`${anchor}-title`} data-reveal class="text-section">
            {title}
          </h2>
          <p class="mt-5 max-w-[34ch] text-fg-muted">
            Wenn deine Frage nicht dabei ist, schreib mir an{' '}
            <a class={link} href={`mailto:${site.contactEmail}`}>
              {site.contactEmail}
            </a>
            .
          </p>
        </div>
        <div class="grid border-t-2 border-line-bold md:col-span-7">{children}</div>
      </div>
    </Section>
  )
}
