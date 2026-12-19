/**
 * The files the server sends as they are: `public/` (favicons, share images,
 * robots.txt) revalidated by ETag, and the build's hashed `/assets/` kept for a year.
 * Indexed once at start, so only these files exist: no directory listing, no dotfile,
 * no path outside them.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import type { AssetManifest } from '@lib/assets'

interface StaticFile {
  path: string
  etag: string
  type: string
  cacheControl: string
}

const IMMUTABLE = 'public, max-age=31536000, immutable'
const REVALIDATE = 'public, max-age=0'

const TYPES: Record<string, string> = {
  avif: 'image/avif',
  css: 'text/css; charset=utf-8',
  ico: 'image/x-icon',
  jpg: 'image/jpeg',
  js: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  png: 'image/png',
  svg: 'image/svg+xml',
  txt: 'text/plain; charset=utf-8',
  webmanifest: 'application/manifest+json',
  webp: 'image/webp',
  woff2: 'font/woff2',
  xml: 'application/xml; charset=utf-8',
}

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.')) return []

    const path = join(dir, entry.name)

    return entry.isDirectory() ? filesUnder(path) : [path]
  })

const index = (dir: string, prefix: string, cacheControl: string, into: Map<string, StaticFile>): void => {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return

  for (const path of filesUnder(dir)) {
    const url = `${prefix}/${relative(dir, path).split(sep).join('/')}`
    const extension = path.slice(path.lastIndexOf('.') + 1)

    into.set(url, {
      path,
      etag: `"${Bun.hash(readFileSync(path)).toString(36)}"`,
      type: TYPES[extension] ?? 'application/octet-stream',
      cacheControl,
    })
  }
}

export interface StaticFiles {
  /** The answer for a GET or HEAD of a known file, else undefined. */
  serve: (request: Request, pathname: string) => Response | undefined
  /** The build manifest, when there is a build. */
  manifest: AssetManifest | undefined
}

/**
 * `root` holds `public/` and `dist/assets/` (the project, or /app in the image). In
 * development the assets are rebuilt under the same names while the server runs, so
 * they are read on each request and never stored.
 */
export const staticFiles = (root: string, { development = false } = {}): StaticFiles => {
  const files = new Map<string, StaticFile>()
  const built = join(root, 'dist', 'assets')

  index(join(root, 'public'), '', REVALIDATE, files)
  index(built, '/assets', IMMUTABLE, files)
  files.delete('/assets/manifest.json')

  const manifestPath = join(built, 'manifest.json')
  const manifest = existsSync(manifestPath) ? (JSON.parse(readFileSync(manifestPath, 'utf8')) as AssetManifest) : undefined

  return {
    manifest,
    serve(request, pathname) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return undefined

      if (development && pathname.startsWith('/assets/') && pathname !== '/assets/manifest.json') {
        const path = join(built, pathname.slice('/assets/'.length))

        if (!/^[\w.-]+$/.test(pathname.slice('/assets/'.length)) || !existsSync(path)) return undefined

        return new Response(Bun.file(path), { headers: { 'Cache-Control': 'no-store' } })
      }

      const file = files.get(pathname)

      if (!file) return undefined

      const headers = { 'Content-Type': file.type, 'Cache-Control': file.cacheControl, ETag: file.etag }

      if (request.headers.get('if-none-match') === file.etag) return new Response(null, { status: 304, headers })

      return new Response(request.method === 'HEAD' ? null : Bun.file(file.path), { headers })
    },
  }
}
