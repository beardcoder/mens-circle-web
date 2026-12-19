import { cx } from '@lib/ui'
import type { Children, PropsWithChildren } from '@kitajs/html'

interface Props extends PropsWithChildren {
  label: string
  value: Children
  /** `column`: one of a row of facts across the window, under a thick rule. `row`: one line of a list, the label in front. */
  layout?: 'column' | 'row'
  /** Shown from `lg` only: where a narrow page already says the fact elsewhere. */
  wideOnly?: boolean
}

/** A fact: its label, the value in the display face, a note. No icon and no box. */
export default function Fact({ label, value, layout = 'column', wideOnly = false, children }: Props) {
  const row = layout === 'row'
  const hasNote = children !== undefined

  return (
    <div
      class={cx(
        'min-w-0',
        row
          ? 'grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 border-t-2 border-line-bold py-4 sm:grid-cols-[6rem_minmax(0,1fr)]'
          : 'content-start border-t-4 border-line-bold pt-4 pr-4 pl-gutter',
        wideOnly ? 'hidden lg:grid' : 'grid',
      )}
    >
      <dt class={cx('text-fg-muted', row && 'pt-1')}>{label}</dt>
      <dd class={cx('font-display font-extrabold text-balance', row ? 'text-[1.625rem] leading-[1.05]' : 'mt-1 text-sub')}>{value}</dd>
      {hasNote && <dd class={cx('text-base text-fg-muted', row ? 'col-start-2 mt-1 min-w-0' : 'mt-2')}>{children}</dd>}
    </div>
  )
}
