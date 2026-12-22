/**
 * The Web Cache API (`caches`) that Hono's cache middleware (hono/cache) stores pages
 * in. Bun has none, so the process keeps one cache in memory, whatever its name: an
 * entry is fresh for five minutes, it holds at most 64, and the oldest goes first. A
 * write empties it with `caches.delete()` (src/app.tsx). One process only, like the rest.
 * hono/cache only opens, matches and puts, always with the request's URL as a string.
 */
const FRESH_MS = 5 * 60_000
const MAX_ENTRIES = 64

interface Entry {
  /** A Blob keeps the body's type: Bun leaves Content-Type off a text response until it is sent. */
  body: Blob
  init: ResponseInit
  storedAt: number
}

const entries = new Map<string, Entry>()

const pages = {
  async match(key: string): Promise<Response | undefined> {
    const entry = entries.get(key)

    if (!entry) return undefined

    if (Date.now() - entry.storedAt > FRESH_MS) {
      entries.delete(key)

      return undefined
    }

    return new Response(entry.body, entry.init)
  },

  async put(key: string, response: Response): Promise<void> {
    const init = { status: response.status, statusText: response.statusText, headers: [...response.headers] }

    entries.delete(key)
    entries.set(key, { body: await response.blob(), init, storedAt: Date.now() })

    // Map keeps insertion order: the first key is the oldest entry.
    if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value!)
  },
}

/** Gives the process `caches` unless the runtime has its own. */
export const provideCaches = (): void => {
  globalThis.caches ??= {
    open: async () => pages,
    delete: async () => (entries.clear(), true),
  } as unknown as CacheStorage
}
