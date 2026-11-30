/**
 * Regenerates every logo and favicon file, the master included, from the drawing in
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

/** The ring alone, its points at the edges: the master, the logo files, the mail marks. */
const MARK: Variant = { fill: BRAND.accent }
/** A browser tab: the drawing on the 16px grid. */
const TAB: Variant = { fill: BRAND.accent, tab: true }
/** On a ground, with air around it. */
const ON_GROUND = (fill: string, background: string): Variant => ({ fill, background, radius: 0.4 })
/**
 * Home screen, maskable and touch icons: the ember ring on ink, its points inside the
 * maskable safe circle (40 % of the side from the centre). iOS fills transparency black.
 */
const TILE: Variant = { fill: BRAND.accent, background: BRAND.ink, radius: 0.38 }

/** The SVG files at their size, path → options; `src/icons/logo.svg` is the master too. */
export const SVG_VARIANTS: Record<string, MarkOptions> = {
  'brand/logo/logo.svg': { size: 64, fill: 'currentColor' },
  'src/icons/logo.svg': { size: 64, fill: 'currentColor' },
  'brand/logo/logo-accent.svg': { size: 64, ...MARK },
  'brand/logo/logo-accent-on-paper.svg': { size: 64, ...ON_GROUND(BRAND.accent, BRAND.paper) },
  'brand/logo/logo-paper-on-ink.svg': { size: 64, ...ON_GROUND(BRAND.paper, BRAND.ink) },
  'brand/logo/logo-black.svg': { size: 64, fill: '#000000' },
  'brand/logo/logo-white.svg': { size: 64, fill: '#ffffff' },
  'public/favicon.svg': { size: 16, ...TAB },
  'public/images/logo.svg': { size: 64, ...MARK },
  'public/images/logo-color.svg': { size: 64, ...MARK },
}

/** Every referenced PNG at its existing name and size. */
const PNG_VARIANTS: [path: string, size: number, opts: Variant][] = [
  ['public/images/logo.png', 395, MARK],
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
