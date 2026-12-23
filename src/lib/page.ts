import type { Context } from 'hono'
import { getContext } from 'hono/context-storage'

interface Analytics {
  origin: string
  websiteId: string
}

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

export const currentPage = (): CurrentPage => {
  const c = getContext<AppEnv>()

  return { url: new URL(c.req.url), site: c.var.site, analytics: c.var.analytics }
}
