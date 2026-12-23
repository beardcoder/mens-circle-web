/**
 * The page being rendered: its URL as requested, the site's public origin, and
 * analytics when it is on. The app puts `site` and `analytics` on every request's
 * context (src/app.tsx); a view or component reads them with `currentPage()`, also
 * after an `await` (hono/context-storage).
 */
import type { Context } from 'hono'
import { getContext } from 'hono/context-storage'

interface Analytics {
  origin: string
  websiteId: string
}

/** The app's Hono env: what every request's context carries. */
export interface AppEnv {
  Variables: {
    site: URL
    analytics: Analytics | null
  }
}

export type PageContext = Context<AppEnv>

export type Loaded<T extends (c: PageContext) => unknown> = Exclude<Awaited<ReturnType<T>>, Response>

interface CurrentPage {
  url: URL
  site: URL
  analytics: Analytics | null
}

/** The page being rendered; only while a request is handled. */
export const currentPage = (): CurrentPage => {
  const c = getContext<AppEnv>()

  return { url: new URL(c.req.url), site: c.var.site, analytics: c.var.analytics }
}
