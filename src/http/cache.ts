/**
 * The public route cache: rendered public pages and JSON, in process, keyed by path
 * alone (a query string or cookie neither bypasses nor fragments it), 64 entries.
 * A route opts in after complete reads (`ctx.publicCache`). Five minutes fresh, five
 * more served stale while one re-render runs; every write empties it at once
 * (`purgePublicCache`), so the lifetime only bounds what changes with the clock.
 */
const MAX_ENTRIES = 64
const FRESH_MS = 300_000
const STALE_MS = 300_000

interface Entry {
  status: number
  headers: [string, string][]
  body: Uint8Array<ArrayBuffer>
  storedAt: number
}

const entries = new Map<string, Entry>()
const refreshing = new Set<string>()

/** Bumped by every purge, so a render that started before a write never stores its stale view. */
let generation = 0

export type CacheState = 'HIT' | 'STALE' | 'MISS'

export const cached = (path: string): { entry: Entry; state: 'HIT' | 'STALE' } | undefined => {
  const entry = entries.get(path)

  if (!entry) return undefined

  const age = Date.now() - entry.storedAt

  if (age > FRESH_MS + STALE_MS) {
    entries.delete(path)

    return undefined
  }

  // Most recently used last.
  entries.delete(path)
  entries.set(path, entry)

  return { entry, state: age <= FRESH_MS ? 'HIT' : 'STALE' }
}

export const currentGeneration = (): number => generation

export const store = async (path: string, response: Response, since: number): Promise<Entry> => {
  const entry = { status: response.status, headers: [...response.headers], body: new Uint8Array(await response.arrayBuffer()), storedAt: Date.now() }

  if (since === generation) {
    entries.delete(path)
    entries.set(path, entry)

    while (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value!)
  }

  return entry
}

/** One background re-render per stale path at a time. */
export const refreshOnce = (path: string, render: () => Promise<void>): void => {
  if (refreshing.has(path)) return

  refreshing.add(path)
  void render()
    .catch(() => undefined)
    .finally(() => refreshing.delete(path))
}

export const toResponse = ({ status, headers, body }: Entry, state: CacheState, head = false): Response => {
  const response = new Response(head ? null : body, { status, headers })

  response.headers.set('X-Cache', state)
  response.headers.set('Content-Length', String(body.byteLength))

  return response
}

/** After every write that changes what the public pages show. */
export const purgePublicCache = (): void => {
  generation++
  entries.clear()
}
