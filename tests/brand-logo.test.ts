import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'bun:test'

import { SVG_VARIANTS } from '../scripts/brand-logo'
import { ico } from '../src/lib/brand/ico'
import { markOutlines, markSvg } from '../src/lib/brand/logo'
import { BRAND } from '../src/lib/shared/brand'

const ROOT = resolve(import.meta.dir, '..')
const read = (path: string): string => readFileSync(resolve(ROOT, path), 'utf8')

const svgsIn = (dir: string): string[] =>
  readdirSync(resolve(ROOT, dir))
    .filter((name) => name.endsWith('.svg'))
    .map((name) => `${dir}/${name}`)

describe('logo files', () => {
  const allowed = new Set<string>([...Object.values(BRAND), '#000000', '#ffffff'])
  const files = [...svgsIn('brand/logo'), ...svgsIn('public/images'), 'public/favicon.svg']

  test.each(files)('%s uses brand colours only', (path) => {
    const hexes = read(path).match(/#[0-9a-f]{3,8}\b/gi) ?? []

    for (const hex of hexes) expect(allowed).toContain(hex.toLowerCase())
  })

  test.each(Object.entries(SVG_VARIANTS))('%s is what the drawing produces', (path, opts) => {
    expect(read(path)).toBe(markSvg(opts))
  })
})

describe('the icon on the pixel grid', () => {
  /** The x of the upright sides (every corner but the two points). */
  const xs = (points: readonly (readonly [number, number])[]): number[] => points.filter((_, i) => i % 3 !== 0).map(([x]) => x)

  test.each([16, 32, 48])('the tab drawing at %ipx: every corner on a whole or half pixel, upright sides on pixel edges', (size) => {
    const { outer, inner, centre } = markOutlines({ size, tab: true })

    for (const [x, y] of [...outer, ...inner, ...centre]) {
      expect(Number.isInteger(x * 2)).toBe(true)
      expect(Number.isInteger(y * 2)).toBe(true)
    }

    for (const x of [...xs(outer), ...xs(inner), ...xs(centre)]) expect(Number.isInteger(x)).toBe(true)

    // Symmetric about the middle, and the points stay inside the square.
    expect(outer[0]).toEqual([size / 2, 0])
    expect(outer[3]).toEqual([size / 2, size])
  })

  test('the tab drawing is a 2px ring with a 4px centre at 16px', () => {
    const { outer, inner, centre } = markOutlines({ size: 16, tab: true })

    expect(outer[1]![0] - inner[1]![0]).toBe(2)
    expect(centre[1]![0] - centre[5]![0]).toBe(4)
  })

  test.each([72, 96, 128, 144, 152, 180, 192, 384, 512])('the %ipx tile: upright sides on whole pixels, points inside the safe circle', (size) => {
    const { outer, inner, centre } = markOutlines({ size, radius: 0.38 })

    for (const x of [...xs(outer), ...xs(inner), ...xs(centre)]) expect(Number.isInteger(x)).toBe(true)
    expect(size / 2 - outer[0]![1]).toBeLessThanOrEqual(0.4 * size)
  })

  test('an odd size still puts its upright sides on whole pixels', () => {
    const { outer } = markOutlines({ size: 395 })

    for (const x of xs(outer)) expect(Number.isInteger(x)).toBe(true)
    expect(outer[0]![1]).toBeGreaterThanOrEqual(0)
  })

  test('only 16, 32 and 48px have a tab drawing', () => {
    expect(() => markOutlines({ size: 24, tab: true })).toThrow()
  })
})

describe('ico', () => {
  test('writes an ICONDIR and entries that point at each PNG', () => {
    const pngs = [16, 32, 48].map((size) => ({ size, png: new Uint8Array(size).fill(size) }))
    const out = ico(pngs)
    const view = new DataView(out.buffer)

    expect(view.getUint16(0, true)).toBe(0)
    expect(view.getUint16(2, true)).toBe(1)
    expect(view.getUint16(4, true)).toBe(3)

    let offset = 6 + 16 * 3

    pngs.forEach(({ size, png }, index) => {
      const entry = 6 + 16 * index

      expect(view.getUint8(entry)).toBe(size)
      expect(view.getUint16(entry + 6, true)).toBe(32)
      expect(view.getUint32(entry + 8, true)).toBe(png.length)
      expect(view.getUint32(entry + 12, true)).toBe(offset)
      expect(out.slice(offset, offset + png.length)).toEqual(png)
      offset += png.length
    })

    expect(out.length).toBe(offset)
  })

  test('stores 256 as 0 and refuses larger sizes', () => {
    expect(ico([{ size: 256, png: new Uint8Array(1) }])[6]).toBe(0)
    expect(() => ico([{ size: 512, png: new Uint8Array(1) }])).toThrow()
  })
})
