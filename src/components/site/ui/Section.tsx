import type { PropsWithChildren } from 'hono/jsx'
import { cx } from '@lib/ui'
import Container from '@components/shared/Container'

type Ground = 'default' | 'alt' | 'dark' | 'moss'
type Space = 'default' | 'band' | 'none'
type Cut = 'up' | 'down'

interface Props extends PropsWithChildren {
  id?: string
  ground?: Ground
  space?: Space
  labelledby?: string
  class?: string
  cut?: Cut
  innerClass?: string
}

const GROUNDS: Record<Ground, string> = {
  default: 'bg-ground',
  alt: 'surface-alt',
  dark: 'surface-dark',
  moss: 'surface-moss',
}

const SPACES: Record<Space, string> = {
  default: 'py-section',
  band: 'py-band',
  none: '',
}

const CUTS: Record<Cut, string> = {
  up: 'cut-up',
  down: 'cut-down',
}

export default function Section({ id, ground = 'default', space = 'default', cut, labelledby, class: className, innerClass, children }: Props) {
  return (
    <section id={id} aria-labelledby={labelledby} class={cx('relative overflow-x-clip', GROUNDS[ground], SPACES[space], cut && CUTS[cut], className)}>
      <Container class={innerClass}>{children}</Container>
    </section>
  )
}
