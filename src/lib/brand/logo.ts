/**
 * The icon: the breath pacer's hexagon (BreathPacer.astro) as an ember ring, point
 * up, with a small solid hexagon at its centre. Every logo, favicon and touch icon is drawn here, in pixels of
 * the file it becomes, so its edges fall where the pixels are:
 *
 * - Tab sizes (16, 32 and 48px: `favicon.svg`, the PNGs and `favicon.ico`) use one
 *   drawing laid on the 16px grid, scaled by whole numbers: the upright sides sit on
 *   pixel edges, the ring is 2px wide, the slanted sides rise one pixel for every
 *   two across, so their edge repeats evenly down the side, and the points land
 *   between the two middle columns. The centre is 4px wide, 3px from the ring.
 * - Larger sizes use the true hexagon (sides at 30°), its upright sides, the ring and
 *   the centre snapped to whole pixels for the output's size.
 *
 * Pure and deterministic: `scripts/brand-logo.ts` writes the files,
 * `tests/brand-logo.test.ts` guards them.
 */

type Point = readonly [x: number, y: number]

export interface MarkOptions {
  /** The side of the square output in px: the viewBox, and the PNG's size. */
  size: number
  /** The ring's colour: a hex or `currentColor`. */
  fill: string
  /** A square ground behind the ring; transparent when absent. */
  background?: string
  /**
   * Centre to point as a fraction of the side, for the true hexagon (0.5: the points
   * touch the edges). Ignored by the tab drawing, which always fills its grid.
   */
  radius?: number
  /** The tab drawing on the 16px grid; `size` must be 16, 32 or 48. */
  tab?: boolean
}

const SVG_NS = 'http://www.w3.org/2000/svg'

/** The ring's width as a share of the hexagon's width, the same at every size (2px of 14 in a tab). */
export const RING = 1 / 7

/** The centre's width as a share of the hexagon's width (4px of 14 in a tab). */
export const CENTRE = 2 / 7

/** The tab drawing on the 16px grid: outer and inner outline, clockwise from the top point. */
export const TAB_GRID = {
  outer: [
    [8, 0],
    [15, 3.5],
    [15, 12.5],
    [8, 16],
    [1, 12.5],
    [1, 3.5],
  ],
  inner: [
    [8, 2],
    [13, 4.5],
    [13, 11.5],
    [8, 14],
    [3, 11.5],
    [3, 4.5],
  ],
  centre: [
    [8, 6],
    [10, 7],
    [10, 9],
    [8, 10],
    [6, 9],
    [6, 7],
  ],
} as const satisfies Record<string, readonly Point[]>

/** At most three decimals, no trailing zeros: the same input always prints the same. */
const num = (value: number): string => String(Number(value.toFixed(3)))

const outline = (points: readonly Point[]): string => `M${points.map(([x, y]) => `${num(x)} ${num(y)}`).join(' L')}Z`

/** A point-up regular hexagon: centre and apothem (centre to an upright side). */
const hexagon = (cx: number, cy: number, apothem: number): Point[] => {
  const r = (2 * apothem) / Math.sqrt(3)

  return [
    [cx, cy - r],
    [cx + apothem, cy - r / 2],
    [cx + apothem, cy + r / 2],
    [cx, cy + r],
    [cx - apothem, cy + r / 2],
    [cx - apothem, cy - r / 2],
  ]
}

interface Outlines {
  outer: Point[]
  inner: Point[]
  centre: Point[]
}

/** The ring (outer and inner outline) and the centre, in the output's pixels. */
export const markOutlines = ({ size, radius = 0.5, tab = false }: Pick<MarkOptions, 'size' | 'radius' | 'tab'>): Outlines => {
  if (tab) {
    const scale = size / 16

    if (![1, 2, 3].includes(scale)) throw new Error('The tab drawing is made for 16, 32 and 48px.')

    const at = (points: readonly Point[]): Point[] => points.map(([x, y]) => [x * scale, y * scale])

    return { outer: at(TAB_GRID.outer), inner: at(TAB_GRID.inner), centre: at(TAB_GRID.centre) }
  }

  if (radius <= 0 || radius > 0.5) throw new Error('radius must be in (0, 0.5].')

  const c = size / 2
  // The largest apothem whose upright sides fall on whole pixels and whose points stay inside the radius.
  const apothem = Math.floor(c + (radius * size * Math.sqrt(3)) / 2) - c
  const ring = Math.max(1, Math.round(2 * apothem * RING))
  // Upright sides on whole pixels: the centre's width keeps the parity of the side.
  const centre = Math.round(c + apothem * CENTRE) - c

  return { outer: hexagon(c, c, apothem), inner: hexagon(c, c, apothem - ring), centre: hexagon(c, c, centre) }
}

/** The icon as an SVG file: a square of `size` px, ring and centre as one even-odd path. */
export const markSvg = (opts: MarkOptions): string => {
  const { size, fill, background } = opts
  const { outer, inner, centre } = markOutlines(opts)
  const lines = [`<svg xmlns="${SVG_NS}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`]

  if (background) lines.push(`  <rect width="${size}" height="${size}" fill="${background}"/>`)

  lines.push(`  <path fill="${fill}" fill-rule="evenodd" d="${outline(outer)} ${outline(inner)} ${outline(centre)}"/>`, '</svg>', '')

  return lines.join('\n')
}
