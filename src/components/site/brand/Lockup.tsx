import site from '@data/site.json'
import { cx } from '@lib/jsx'

/**
 * The word mark: the brand name in Big Shoulders Display 800, nothing beside it
 * (CLAUDE.md, "Design"). Size it with `class` (font size). `stack` (the bar and the
 * menu) sets it on two lines on phones and keeps only its first word below 24rem,
 * below 30rem beside an event's longer action.
 */
interface Props {
  class?: string
  stack?: 'site' | 'event'
}

export default function Lockup({ class: className, stack }: Props) {
  const [name, ...rest] = site.siteName.split(' ')
  const firstWordOnly = stack === 'event' ? 'max-[30rem]:sr-only' : 'max-[24rem]:sr-only'

  return (
    <span class={cx('font-display leading-none font-extrabold', className)}>
      {stack ? (
        <>
          {name}
          <span class={cx(firstWordOnly, 'max-sm:block')}> {rest.join(' ')}</span>
        </>
      ) : (
        site.siteName
      )}
    </span>
  )
}
