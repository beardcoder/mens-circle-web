import { cx } from '@lib/ui'
import site from '@data/site.json'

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
