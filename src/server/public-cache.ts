import type { APIContext } from 'astro'

/**
 * Every cached public response shows stored content and carries these tags; the
 * forms and every write in the back office purge them (`purgePublicCache`).
 */
const PUBLIC_TAGS = ['events', 'registrations', 'testimonials']

/**
 * Route-cache lifetime of public pages and JSON: five minutes fresh, five more served
 * while a re-render runs. Every change purges the tags at once, so the lifetime only
 * bounds what changes with the clock (an evening passing).
 */
export const PUBLIC_CACHE = { maxAge: 300, swr: 300, tags: PUBLIC_TAGS }

/** Called after every write that changes what the public pages show. */
export const purgePublicCache = ({ cache }: Pick<APIContext, 'cache'>): Promise<void> => cache.invalidate({ tags: PUBLIC_TAGS })
