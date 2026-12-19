/**
 * Builds what the browser loads into `dist/assets/`, named by content hash: the
 * stylesheet (Tailwind over `src/styles/global.css`, then Lightning CSS for the
 * supported browsers), the site's script (`src/client/site.ts`), the fonts and the
 * images under `src/assets/`. `dist/assets/manifest.json` tells the server what the
 * pages link (lib/assets.ts). The server itself runs from source and needs no build.
 *
 *   bun scripts/build.ts          production (minified)
 *   bun scripts/build.ts --dev    readable, for `bun run dev`
 */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join, relative } from 'node:path'

import { compile, optimize } from '@tailwindcss/node'
import { Scanner } from '@tailwindcss/oxide'
import { transform } from 'lightningcss'

import type { AssetManifest } from '../src/lib/assets'

const root = join(import.meta.dir, '..')
const out = join(root, 'dist', 'assets')
const dev = process.argv.includes('--dev')

const version = (major: number, minor = 0): number => (major << 16) | (minor << 8)

/** The browsers the CSS is written down for (as before: Chrome and Edge 111, Firefox 113, Safari 16.4); `light-dark()` is lowered for them. */
const targets = { chrome: version(111), edge: version(111), firefox: version(113), safari: version(16, 4), ios_saf: version(16, 4) }

/** The file's name with its content hash; in development the plain name, so the manifest never changes. */
const hashed = (name: string, content: Uint8Array | string): string => {
  const extension = extname(name)

  if (dev) return name

  return `${basename(name, extension)}.${Bun.hash(content).toString(36).slice(0, 8)}${extension}`
}

const filesUnder = async (dir: string): Promise<string[]> =>
  (await readdir(dir, { withFileTypes: true, recursive: true })).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name))

/** Fonts and images, copied under their hashed names; the key is the path under `src/assets/`. */
async function copyFiles(): Promise<Record<string, string>> {
  const files: Record<string, string> = {}

  for (const folder of ['fonts', 'images']) {
    for (const path of await filesUnder(join(root, 'src', 'assets', folder))) {
      if (path.endsWith('.md')) continue

      const content = await readFile(path)
      const name = hashed(basename(path), content)

      await writeFile(join(out, name), content)
      files[relative(join(root, 'src', 'assets'), path)] = `/assets/${name}`
    }
  }

  return files
}

/** Tailwind over the sources, then the font links, then Lightning CSS (nesting and `light-dark()` lowered for the targets). */
async function buildStylesheet(files: Record<string, string>): Promise<string> {
  const input = join(root, 'src', 'styles', 'global.css')
  const compiler = await compile(await readFile(input, 'utf8'), { base: dirname(input), onDependency: () => undefined })
  // `source('..')` on the import is the root to scan; `@source not` lines narrow it.
  const scanRoot = compiler.root === 'none' ? [] : [{ ...(compiler.root ?? { base: root, pattern: '**/*' }), negated: false }]
  const scanner = new Scanner({ sources: [...scanRoot, ...compiler.sources] })
  const tailwind = optimize(compiler.build(scanner.scan()), { minify: false }).code

  // `url('/assets/fonts/<file>')` in fonts.css names the font by its source path.
  const linked = tailwind.replace(/\/assets\/(fonts\/[\w.-]+)/g, (path, source: string) => files[source] ?? path)

  const { code } = transform({
    filename: 'site.css',
    code: Buffer.from(linked),
    minify: !dev,
    targets,
    drafts: { customMedia: true },
    errorRecovery: true,
  })
  const name = hashed('site.css', code)

  await writeFile(join(out, name), code)

  return `/assets/${name}`
}

/** The site's one script: the behaviours of the components (src/client/site.ts). */
async function buildScript(): Promise<string> {
  const result = await Bun.build({
    entrypoints: [join(root, 'src', 'client', 'site.ts')],
    outdir: out,
    target: 'browser',
    format: 'esm',
    minify: !dev,
    sourcemap: dev ? 'inline' : 'none',
    naming: dev ? '[name].[ext]' : '[name].[hash].[ext]',
    define: { 'process.env.NODE_ENV': JSON.stringify(dev ? 'development' : 'production') },
  })

  if (!result.success) throw new AggregateError(result.logs, 'The client script did not build')

  return `/assets/${basename(result.outputs[0].path)}`
}

await rm(out, { recursive: true, force: true })
await mkdir(out, { recursive: true })

const files = await copyFiles()
const manifest: AssetManifest = {
  stylesheet: await buildStylesheet(files),
  script: await buildScript(),
  fonts: [files['fonts/big-shoulders-display.woff2'], files['fonts/public-sans.woff2']],
  files,
}

await writeFile(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
console.info(`Built ${Object.keys(files).length + 2} files into dist/assets (${dev ? 'development' : 'production'}).`)
