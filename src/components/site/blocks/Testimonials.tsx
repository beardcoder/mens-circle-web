import { cx, link } from '@lib/ui'

import Section from '@components/site/ui/Section'

/**
 * What men who were there wrote: every voice in full, up to three side by side,
 * each under an ember rule with its author; a single voice is set large, so the band
 * is not two thirds empty. While none is published only the
 * link to share one; a failed read says so.
 */
/** A published voice as the public pages show it. */
export interface TestimonialDTO {
  quote: string
  author: string | null
  role: string | null
}

interface Props {
  items: TestimonialDTO[] | null
  anchor: string
  title: string
  errorText: string
  linkUrl: string
  linkLabel: string
}

export default function Testimonials({ items, anchor, title, errorText, linkUrl, linkLabel }: Props) {
  const single = items?.length === 1

  return (
    <Section id={anchor} cut="down" labelledby={`${anchor}-title`}>
      <h2 id={`${anchor}-title`} data-reveal class={cx('text-section', !items?.length && 'sr-only')}>
        {title}
      </h2>
      {items === null && <p class="text-fg-muted">{errorText}</p>}
      {items?.length ? (
        <ul role="list" class={cx('mt-14 grid gap-x-12 gap-y-12', !single && 'lg:grid-cols-3')}>
          {items.map((item) => (
            <li>
              <figure
                class={cx('border-t-4 border-accent pt-5', single ? 'grid gap-x-grid gap-y-4 lg:grid-cols-12 lg:items-baseline' : 'flex h-full flex-col')}
              >
                <blockquote safe class={cx('whitespace-pre-line wrap-anywhere', single ? 'font-display text-quote font-extrabold lg:col-span-9' : 'text-lg')}>
                  „{item.quote}“
                </blockquote>
                <figcaption class={cx('text-base', single ? 'lg:col-span-3' : 'mt-5')}>
                  <strong safe>{item.author}</strong>
                  {item.role && (
                    <span safe class="text-fg-muted">
                      , {item.role}
                    </span>
                  )}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      ) : null}
      <p class={cx(items?.length ? 'mt-12' : 'mt-2')}>
        <a class={link} href={linkUrl}>
          {linkLabel}
        </a>
      </p>
    </Section>
  )
}
