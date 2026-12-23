import type { PropsWithChildren } from 'hono/jsx'
import { cx } from '@lib/ui'

interface Props extends PropsWithChildren {
  class?: string
}

export default function Container({ class: className, children }: Props) {
  return <div class={cx('mx-auto w-full max-w-page px-gutter', className)}>{children}</div>
}
