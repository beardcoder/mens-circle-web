import type { PropsWithChildren } from 'hono/jsx'
import { cx } from '@lib/ui'

/** The page's width: up to 1280px of content, 20 / 40 / 64 / 80px from the window (`gutter`). Header, sections and footer share these edges. */
interface Props extends PropsWithChildren {
  class?: string
}

export default function Container({ class: className, children }: Props) {
  return <div class={cx('mx-auto w-full max-w-page px-gutter', className)}>{children}</div>
}
