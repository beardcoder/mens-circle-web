/**
 * The security settings of Hono's middleware (src/app.tsx).
 *
 * - The page CSP, as secureHeaders takes it: scripts from this origin, the map
 *   (atlas.bayern.de), analytics when configured, and the inline <head> scripts by
 *   their hash (src/scripts/inline.ts); never 'unsafe-inline' for scripts. A new
 *   third-party host goes into these directives.
 * - The CSRF check on every write (hono/csrf); never remove it.
 */
import { createHash } from 'node:crypto'

import { csrf } from 'hono/csrf'
import type { secureHeaders } from 'hono/secure-headers'

import { bootScript, fontScript, speculationRules } from './scripts/inline'

const ATLAS = 'https://atlas.bayern.de'

const sha256 = (code: string): string => `'sha256-${createHash('sha256').update(code).digest('base64')}'`

const INLINE_HASHES = [bootScript, fontScript, speculationRules].map(sha256)

type ContentSecurityPolicy = NonNullable<NonNullable<Parameters<typeof secureHeaders>[0]>['contentSecurityPolicy']>

export const contentSecurityPolicy = (analyticsOrigin = ''): ContentSecurityPolicy => {
  const analytics = analyticsOrigin ? [analyticsOrigin] : []

  return {
    defaultSrc: ["'self'"],
    imgSrc: ["'self'", 'data:'],
    fontSrc: ["'self'"],
    connectSrc: ["'self'", ...analytics],
    frameSrc: [ATLAS],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
    scriptSrc: ["'self'", ATLAS, ...analytics, ...INLINE_HASHES],
    styleSrc: ["'self'", "'unsafe-inline'"],
  }
}

/**
 * A write from another site is refused (403). Accepted: the browser's
 * `Sec-Fetch-Site: same-origin`, or an `Origin` that is the public origin (behind the
 * TLS proxy the request itself reads http://) or the host the request was sent to
 * (run locally). A forwarded host is no part of it.
 */
export const sameSiteWrites = (site: URL) =>
  csrf({ origin: (origin, c) => origin === site.origin || (URL.canParse(origin) && new URL(origin).host === c.req.header('host')) })
