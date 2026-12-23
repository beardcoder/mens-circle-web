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

export const sameSiteWrites = (site: URL) =>
  csrf({ origin: (origin, c) => origin === site.origin || (URL.canParse(origin) && new URL(origin).host === c.req.header('host')) })
