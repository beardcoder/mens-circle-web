/** Public mail fonts: the external listmonk browser view needs cross-origin font access. */
import { readFile } from 'node:fs/promises'

import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'

// Big Shoulders Display and Public Sans, the faces the mail templates load.
const fonts = new Set(['big-shoulders-display.woff2', 'public-sans.woff2'])

// Read per request (rare: only mail views load them) instead of held in the page cache.
export default new Hono<AppEnv>().get('/:font', async (c) => {
  const font = c.req.param('font')

  if (!fonts.has(font)) return c.body(null, 404)

  return c.body(new Uint8Array(await readFile(new URL(`../assets/mail/${font}`, import.meta.url))), 200, {
    'Content-Type': 'font/woff2',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'public, max-age=604800, stale-while-revalidate=2592000',
  })
})
