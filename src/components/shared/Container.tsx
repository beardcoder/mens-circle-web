import type { PropsWithChildren } from '@kitajs/html'
import { cx } from '@lib/ui'

/** The page's width: up to 1200px of content, 28 / 40 / 56px from the window. Header, sections and footer share these edges. */
interface Props extends PropsWithChildren {
  class?: string
}

export default function Container({ class: className, children }: Props) {
  return <div class={cx('mx-auto w-full max-w-page px-gutter', className)}>{children}</div>
}
