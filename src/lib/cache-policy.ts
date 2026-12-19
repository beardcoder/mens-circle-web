/**
 * The cache policy of rendered responses, applied by http/app.ts unless a route sets
 * its own. Static files keep their own (http/static.ts): hashed assets immutable, the
 * rest revalidated by ETag. An answer to a form post is always `private, no-store`.
 */

/** The back office and the signed cancel links: never stored anywhere. */
const PRIVATE = /^\/(?:admin|anmeldung)(?:\/|$)/

/** Public HTML and JSON may be stored, but are revalidated before reuse. */
const REVALIDATE = 'public, max-age=0, must-revalidate'

export const cacheControlForRoute = (pathname: string): string => (PRIVATE.test(pathname) ? 'private, no-store' : REVALIDATE)
