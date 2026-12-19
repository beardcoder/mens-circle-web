/**
 * What every response carries for safety, and the check every write passes first.
 * The page CSP admits scripts from this origin, the map (atlas.bayern.de), analytics
 * when configured, and the inline <head> scripts by their hash (src/scripts/inline.ts);
 * never 'unsafe-inline' for scripts. A new third-party host goes into these directives.
 */
import { createHash } from 'node:crypto'

import { bootScript, fontScript, speculationRules } from '../scripts/inline'

const ATLAS = 'https://atlas.bayern.de'

const sha256 = (code: string): string => `'sha256-${createHash('sha256').update(code).digest('base64')}'`

const INLINE_HASHES = [bootScript, fontScript, speculationRules].map(sha256)

export const contentSecurityPolicy = (analyticsOrigin = ''): string =>
  [
    "default-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${analyticsOrigin ? ` ${analyticsOrigin}` : ''}`,
    `frame-src ${ATLAS}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    `script-src 'self' ${ATLAS}${analyticsOrigin ? ` ${analyticsOrigin}` : ''} ${INLINE_HASHES.join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
  ].join('; ')

/** Every response gets these unless it set its own (the cancel page sends no referrer at all). */
export const securityHeaders = (csp: string): Record<string, string> => ({
  'Content-Security-Policy': csp,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
})

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * A write that names no origin, or another site's, is refused before any route sees
 * it. Accepted: the public origin (`APP_URL`) and the host the request was sent to
 * (behind the TLS proxy the request itself reads http://, the browser's Origin https://).
 */
export const crossSiteWrite = (request: Request, site: URL): boolean => {
  if (SAFE_METHODS.has(request.method)) return false

  const origin = request.headers.get('origin')

  if (!origin) return true

  if (origin === site.origin) return false

  return URL.canParse(origin) ? new URL(origin).host !== request.headers.get('host') : true
}
