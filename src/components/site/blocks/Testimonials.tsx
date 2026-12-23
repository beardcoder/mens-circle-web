import { cx, link } from '@lib/ui'

import Section from '@components/site/ui/Section'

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
    <Section id={anchor} ground="moss" cut="down" labelledby={`${anchor}-title`}>
      <h2 id={`${anchor}-title`} data-reveal class={cx('text-section', !items?.length && 'sr-only')}>
        {title}
      </h2>
      {items === null && <p class="text-fg-muted">{errorText}</p>}
      {items?.length ? (
        <ul role="list" class={cx('mt-10 grid gap-x-grid gap-y-12 md:mt-14', !single && 'lg:grid-cols-3')}>
          {items.map((item) => (
            <li>
              <figure
                class={cx('border-t-4 border-accent pt-5', single ? 'grid gap-x-grid gap-y-4 lg:grid-cols-12 lg:items-baseline' : 'flex h-full flex-col')}
              >
                <blockquote class={cx('whitespace-pre-line wrap-anywhere', single ? 'font-display text-quote font-extrabold lg:col-span-9' : 'text-lg')}>
                  „{item.quote}“
                </blockquote>
                {(item.author || item.role) && (
                  <figcaption class={cx('text-base', single ? 'lg:col-span-3' : 'mt-5')}>
                    <strong class="font-display text-xl font-extrabold">{item.author}</strong>
                    {item.role && <span class="text-fg-muted">, {item.role}</span>}
                  </figcaption>
                )}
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
