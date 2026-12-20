/** Public mail fonts: the external listmonk browser view needs cross-origin font access. */
import { readFile } from 'node:fs/promises'

import type { Route } from '../http/route'

// Big Shoulders Display and Public Sans, the faces the mail templates load.
const fonts = new Set(['big-shoulders-display.woff2', 'public-sans.woff2'])

export default {
  // Read per request (rare: only mail views load them) instead of held in the route cache.
  async GET(ctx) {
    const font = ctx.params.font

    if (!fonts.has(font)) return new Response(null, { status: 404 })

    return new Response(new Uint8Array(await readFile(new URL(`../assets/mail/${font}`, import.meta.url))), {
      headers: {
        'Content-Type': 'font/woff2',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=604800, stale-while-revalidate=2592000',
      },
    })
  },
} satisfies Route
