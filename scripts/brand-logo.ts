import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

import sharp from 'sharp'

import { ico } from './brand/ico'
import { type MarkOptions, markSvg } from './brand/logo'
import { BRAND } from '../src/lib/brand/palette'

const ROOT = resolve(import.meta.dir, '..')

type Variant = Omit<MarkOptions, 'size'>

const MARK: Variant = { fill: BRAND.accent }
const TAB: Variant = { fill: BRAND.accent, tab: true }
const TILE: Variant = { fill: BRAND.accent, background: BRAND.ink, radius: 0.38 }

export const SVG_VARIANTS: Record<string, MarkOptions> = {
  'public/favicon.svg': { size: 16, ...TAB },
}

const PNG_VARIANTS: [path: string, size: number, opts: Variant][] = [
  ['public/images/logo-color.png', 512, MARK],
  ['public/favicon-180x180.png', 180, TILE],
  ['public/favicon-192x192.png', 192, TILE],
  ['public/favicon-512x512.png', 512, TILE],
]

const ICO_SIZES = [16, 32, 48]

const write = (path: string, data: string | Uint8Array): void => {
  const target = resolve(ROOT, path)

  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, data)
  console.log(`wrote ${relative(ROOT, target)}`)
}

const png = async (svg: string): Promise<Uint8Array> => new Uint8Array(await sharp(Buffer.from(svg), { density: 72 }).png({ compressionLevel: 9 }).toBuffer())

const writeSvgs = (): void => {
  for (const [path, opts] of Object.entries(SVG_VARIANTS)) write(path, markSvg(opts))
}

const writePngs = async (): Promise<void> => {
  for (const [path, size, opts] of PNG_VARIANTS) write(path, await png(markSvg({ size, ...opts })))

  const images = await Promise.all(ICO_SIZES.map(async (size) => ({ size, png: await png(markSvg({ size, ...TAB })) })))

  write('public/favicon.ico', ico(images))
}

if (import.meta.main) {
  writeSvgs()
  await writePngs()
}
