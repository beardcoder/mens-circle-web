/**
 * The Web Cache API (`caches`) that Hono's cache middleware (hono/cache) stores pages
 * in. Bun has none, so this one lives in the process's memory: an entry is fresh for
 * five minutes, a cache holds at most 64, and the oldest goes first. A write empties
 * it with `caches.delete()` (src/app.tsx). One process only, like the rest.
 */
const FRESH_MS = 5 * 60_000
const MAX_ENTRIES = 64

interface Entry {
  /** A Blob keeps the body's type: Bun leaves Content-Type off a text response until it is sent. */
  body: Blob
  init: ResponseInit
  storedAt: number
}

const keyOf = (request: RequestInfo | URL): string => (request instanceof Request ? request.url : String(request))

class MemoryCache {
  readonly #entries = new Map<string, Entry>()

  async match(request: RequestInfo | URL): Promise<Response | undefined> {
    const key = keyOf(request)
    const entry = this.#entries.get(key)

    if (!entry) return undefined

    if (Date.now() - entry.storedAt > FRESH_MS) {
      this.#entries.delete(key)

      return undefined
    }

    return new Response(entry.body, entry.init)
  }

  async put(request: RequestInfo | URL, response: Response): Promise<void> {
    const key = keyOf(request)
    const init = { status: response.status, statusText: response.statusText, headers: [...response.headers] }

    this.#entries.delete(key)
    this.#entries.set(key, { body: await response.blob(), init, storedAt: Date.now() })

    // Map keeps insertion order: the first key is the oldest entry.
    if (this.#entries.size > MAX_ENTRIES) this.#entries.delete(this.#entries.keys().next().value!)
  }

  async delete(request: RequestInfo | URL): Promise<boolean> {
    return this.#entries.delete(keyOf(request))
  }
}

class MemoryCacheStorage {
  readonly #caches = new Map<string, MemoryCache>()

  async open(name: string): Promise<MemoryCache> {
    let cache = this.#caches.get(name)

    if (!cache) this.#caches.set(name, (cache = new MemoryCache()))

    return cache
  }

  async has(name: string): Promise<boolean> {
    return this.#caches.has(name)
  }

  async delete(name: string): Promise<boolean> {
    return this.#caches.delete(name)
  }

  async keys(): Promise<string[]> {
    return [...this.#caches.keys()]
  }
}

/** Gives the process `caches` unless the runtime has its own. */
export const provideCaches = (): void => {
  globalThis.caches ??= new MemoryCacheStorage() as unknown as CacheStorage
}
