/**
 * The page being rendered: its URL as requested, the site's public origin, and
 * analytics when it is on. The server sets it around each render (`withPage`); a view
 * or component reads it with `currentPage()`, also after an `await`.
 */
import { AsyncLocalStorage } from 'node:async_hooks'

export interface PageContext {
  url: URL
  site: URL
  analytics: { origin: string; websiteId: string } | null
}

const page = new AsyncLocalStorage<PageContext>()

/** The page being rendered; only inside `withPage`. */
export const currentPage = (): PageContext => {
  const context = page.getStore()

  if (!context) throw new Error('currentPage() outside of a page render')

  return context
}

/** Runs a render with its page context. */
export const withPage = <T>(context: PageContext, render: () => T): T => page.run(context, render)
