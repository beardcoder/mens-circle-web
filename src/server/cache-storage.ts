const FRESH_MS = 5 * 60_000
const MAX_ENTRIES = 64

interface Entry {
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

    if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value!)
  },
}

export const provideCaches = (): void => {
  globalThis.caches ??= {
    open: async () => pages,
    delete: async () => (entries.clear(), true),
  } as unknown as CacheStorage
}
