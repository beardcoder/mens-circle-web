type Point = readonly [x: number, y: number]

export interface MarkOptions {
  size: number
  fill: string
  background?: string
  radius?: number
  tab?: boolean
}

const SVG_NS = 'http://www.w3.org/2000/svg'

const RING = 1 / 7

const CENTRE = 2 / 7

const TAB_GRID = {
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

const num = (value: number): string => String(Number(value.toFixed(3)))

const outline = (points: readonly Point[]): string => `M${points.map(([x, y]) => `${num(x)} ${num(y)}`).join(' L')}Z`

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

export const markOutlines = ({ size, radius = 0.5, tab = false }: Pick<MarkOptions, 'size' | 'radius' | 'tab'>): Outlines => {
  if (tab) {
    const scale = size / 16

    if (![1, 2, 3].includes(scale)) throw new Error('The tab drawing is made for 16, 32 and 48px.')

    const at = (points: readonly Point[]): Point[] => points.map(([x, y]) => [x * scale, y * scale])

    return { outer: at(TAB_GRID.outer), inner: at(TAB_GRID.inner), centre: at(TAB_GRID.centre) }
  }

  if (radius <= 0 || radius > 0.5) throw new Error('radius must be in (0, 0.5].')

  const c = size / 2
  const apothem = Math.floor(c + (radius * size * Math.sqrt(3)) / 2) - c
  const ring = Math.max(1, Math.round(2 * apothem * RING))
  const centre = Math.round(c + apothem * CENTRE) - c

  return { outer: hexagon(c, c, apothem), inner: hexagon(c, c, apothem - ring), centre: hexagon(c, c, centre) }
}

export const markSvg = (opts: MarkOptions): string => {
  const { size, fill, background } = opts
  const { outer, inner, centre } = markOutlines(opts)
  const lines = [`<svg xmlns="${SVG_NS}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`]

  if (background) lines.push(`  <rect width="${size}" height="${size}" fill="${background}"/>`)

  lines.push(`  <path fill="${fill}" fill-rule="evenodd" d="${outline(outer)} ${outline(inner)} ${outline(centre)}"/>`, '</svg>', '')

  return lines.join('\n')
}
