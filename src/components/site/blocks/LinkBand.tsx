import { cx } from '@lib/jsx'
import { rowDisc } from '@lib/ui'

import Section from '@components/site/ui/Section'

import { Arrow } from '../../../icons'

/**
 * A page's exit, as a compact band: where someone who has read it goes next. From
 * `lg` the title in the margin (columns 1–3), beside it (4–12) the links as whole
 * rows between thin lines, each a title, an optional line and a small arrow.
 */
interface Props {
  title: string
  titleId: string
  items: { href: string; title: string; text?: string }[]
  /** The stone band by default; the plain stone after a band of its own (the questions on /event). */
  ground?: 'default' | 'alt'
}

export default function LinkBand({ title, titleId, items, ground = 'alt' }: Props) {
  return (
    <Section ground={ground} space="band" labelledby={titleId}>
      <div class="grid grid-cols-1 gap-x-grid gap-y-8 lg:grid-cols-12">
        <div class="grid min-w-0 content-start justify-items-start lg:col-span-3">
          <h2 id={titleId} class="max-w-[16em] text-sub text-fg wrap-anywhere hyphens-auto">
            {title}
          </h2>
        </div>
        <div class="min-w-0 lg:col-span-9 lg:col-start-4">
          <ul class="grid border-t-2 border-line-bold" role="list">
            {items.map((item) => (
              <li class="border-b border-line-strong">
                <a href={item.href} class="group/row grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 py-4">
                  <span class="text-xl font-bold text-fg transition-colors duration-180">{item.title}</span>
                  <span aria-hidden="true" class={cx(rowDisc, 'col-start-2 row-span-2 row-start-1')}>
                    <Arrow class="size-4 motion-safe:transition-transform motion-safe:group-hover/row:translate-x-0.5" />
                  </span>
                  {item.text && <span class="text-base text-fg-muted">{item.text}</span>}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  )
}
