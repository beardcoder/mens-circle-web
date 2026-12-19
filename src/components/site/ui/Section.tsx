import type { PropsWithChildren } from '@kitajs/html'
import { cx } from '@lib/ui'
import Container from '@components/shared/Container'

/**
 * A block of the page. Blocks are parted by space, and by their ground only
 * where it means something: the paper, or a band from edge to edge in a quiet tone
 * (`alt`: information that belongs together) or ink (`dark`: what draws you in
 * and what is spoken in the circle).
 * Each ground re-declares the colour roles (`surface-*` in theme.css), so
 * everything inside follows it. A section clips what bleeds out of it.
 */

type Ground = 'default' | 'alt' | 'dark'
type Space = 'default' | 'band' | 'none'
type Cut = 'up' | 'down'

interface Props extends PropsWithChildren {
  id?: string
  ground?: Ground
  /** `default` is a section's space (88 → 144px); `band` the compact space of a band (56 → 80px). */
  space?: Space
  labelledby?: string
  class?: string
  /** A diagonal top edge that climbs over the section before it. */
  cut?: Cut
  /** Classes for the inner container (grid, etc.). */
  innerClass?: string
}

const GROUNDS: Record<Ground, string> = {
  default: 'bg-ground',
  alt: 'surface-alt',
  dark: 'surface-dark',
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
