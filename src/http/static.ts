/**
 * The files the server sends as they are: `public/` (favicons, share images,
 * robots.txt) revalidated by ETag, and the build's hashed `/assets/` kept for a year.
 * Read once at start into Bun.serve's static routes (Bun answers `If-None-Match`
 * itself), so only these files exist: no directory listing, no dotfile, no path
 * outside them. `root` is the project, /app in the image, or the files embedded in
 * the compiled binary.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

import type { AssetManifest } from '@lib/assets'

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

const typeOf = (path: string): string => TYPES[path.slice(path.lastIndexOf('.') + 1)] ?? 'application/octet-stream'

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.')) return []

    const path = join(dir, entry.name)

    return entry.isDirectory() ? filesUnder(path) : [path]
  })

const isDirectory = (dir: string): boolean => existsSync(dir) && statSync(dir).isDirectory()

export type StaticRoute = Response | ((request: Request) => Response)

export interface StaticFiles {
  /** The build manifest, when there is a build. */
  manifest: AssetManifest | undefined
  /** Bun.serve routes for the files, every answer with `headers` added (the security headers). */
  routes: (headers: Record<string, string>) => Record<string, StaticRoute>
}

/**
 * `root` holds `public/` and `dist/assets/`. In development the assets are rebuilt
 * under the same names while the server runs, so they are read on each request and
 * never stored.
 */
export const staticFiles = (root: string, { development = false } = {}): StaticFiles => {
  const built = join(root, 'dist', 'assets')
  const manifestPath = join(built, 'manifest.json')
  const manifest = existsSync(manifestPath) ? (JSON.parse(readFileSync(manifestPath, 'utf8')) as AssetManifest) : undefined

  const index = (dir: string, prefix: string, cacheControl: string, headers: Record<string, string>): [string, Response][] =>
    isDirectory(dir)
      ? filesUnder(dir).map((path) => {
          const body = readFileSync(path)
          const url = `${prefix}/${relative(dir, path).split(sep).join('/')}`

          return [
            url,
            new Response(body, {
              headers: { ...headers, 'Content-Type': typeOf(path), 'Cache-Control': cacheControl, ETag: `"${Bun.hash(body).toString(36)}"` },
            }),
          ]
        })
      : []

  /** Development: the asset as it is on disk now. */
  const fresh =
    (headers: Record<string, string>) =>
    (request: Request): Response => {
      const name = new URL(request.url).pathname.slice('/assets/'.length)
      const path = join(built, name)

      if (!/^[\w.-]+$/.test(name) || name === 'manifest.json' || !existsSync(path)) return new Response('Not found', { status: 404, headers })

      return new Response(readFileSync(path), { headers: { ...headers, 'Content-Type': typeOf(path), 'Cache-Control': 'no-store' } })
    }

  return {
    manifest,
    routes: (headers) => ({
      ...Object.fromEntries(index(join(root, 'public'), '', REVALIDATE, headers)),
      ...(development
        ? { '/assets/*': fresh(headers) }
        : Object.fromEntries(index(built, '/assets', IMMUTABLE, headers).filter(([url]) => url !== '/assets/manifest.json'))),
    }),
  }
}
