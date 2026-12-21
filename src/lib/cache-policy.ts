/**
 * The `Cache-Control` of every answer (src/app.tsx) unless a route sets its own:
 * the build's hashed files are immutable, public pages and files are revalidated
 * before reuse, the back office and the signed cancel links are never stored, nor is
 * an answer to a write.
 */

/** The back office and the signed cancel links: never stored anywhere. */
const PRIVATE = /^\/(?:admin|anmeldung)(?:\/|$)/

export const IMMUTABLE = 'public, max-age=31536000, immutable'
/** Public HTML, JSON and files may be stored, but are revalidated (ETag) before reuse. */
export const REVALIDATE = 'public, max-age=0, must-revalidate'
export const NO_STORE = 'private, no-store'

export const cacheControlForRoute = (pathname: string): string => (PRIVATE.test(pathname) ? NO_STORE : REVALIDATE)
