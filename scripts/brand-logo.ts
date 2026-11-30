/**
 * Regenerates every icon file (favicons, touch and app icons, the JSON-LD logo, the
 * mail marks) from the drawing in
 * `src/lib/brand/logo.ts` in the brand's colours: `bun scripts/brand-logo.ts`.
 * Change the drawing there, never a file; `tests/brand-logo.test.ts` fails when an
 * SVG drifts.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

import sharp from 'sharp'

import { ico } from '../src/lib/brand/ico'
import { type MarkOptions, markSvg } from '../src/lib/brand/logo'
import { BRAND } from '../src/lib/shared/brand'

const ROOT = resolve(import.meta.dir, '..')

type Variant = Omit<MarkOptions, 'size'>

/** The ring alone, its points at the edges: the JSON-LD logo and the mail marks. */
const MARK: Variant = { fill: BRAND.accent }
/** A browser tab: the drawing on the 16px grid. */
const TAB: Variant = { fill: BRAND.accent, tab: true }
/**
 * Home screen, maskable and touch icons: the ember ring on ink, its points inside the
 * maskable safe circle (40 % of the side from the centre). iOS fills transparency black.
 */
const TILE: Variant = { fill: BRAND.accent, background: BRAND.ink, radius: 0.38 }

/** The SVG files at their size, path → options. */
export const SVG_VARIANTS: Record<string, MarkOptions> = {
  'public/favicon.svg': { size: 16, ...TAB },
}

/** Every referenced PNG at its existing name and size. */
const PNG_VARIANTS: [path: string, size: number, opts: Variant][] = [
  ['public/images/logo-color.png', 512, MARK], // JSON-LD logo (SeoHead)
  ['public/images/logo-mail.png', 160, MARK], // mail masthead, loaded by URL
  ['public/images/logo-flame.png', 160, MARK], // mails already sent
  ['public/favicon-16x16.png', 16, TAB],
  ['public/favicon-32x32.png', 32, TAB],
  ['public/favicon-180x180.png', 180, TILE], // apple-touch-icon
  ...[72, 96, 128, 144, 152, 192, 384, 512].map(
    (size): [string, number, Variant] => [`public/favicon-${size}x${size}.png`, size, TILE], // manifest, "any maskable"
  ),
]

const ICO_SIZES = [16, 32, 48]

const write = (path: string, data: string | Uint8Array): void => {
  const target = resolve(ROOT, path)

  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, data)
  console.log(`wrote ${relative(ROOT, target)}`)
}

/**
 * One SVG pixel is one PNG pixel: rendered at its own size, never scaled, so the
 * edges drawn on the pixel grid stay there and only the slanted ones are smoothed.
 */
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
