/**
 * What views use besides JSX: `raw()` for markup that is safe on purpose, `cx()` for a
 * class list, and the page being rendered (`currentPage()`: its URL and the site's), set
 * by the server around one synchronous render (`renderView`).
 */
import { type Child, Html, renderChild } from './jsx-runtime'

export { type Child, Html } from './jsx-runtime'

/** Markup that is safe on purpose: never a visitor's text. */
export const raw = (html: string): Html => new Html(html)

type ClassValue = string | false | null | undefined | readonly ClassValue[]

/** A class list without the empty parts and without repeats (as Astro's `class:list`). */
export const cx = (...parts: ClassValue[]): string => {
  const tokens = new Set<string>()

  const add = (part: ClassValue): void => {
    if (Array.isArray(part)) part.forEach(add)
    else if (typeof part === 'string') for (const token of part.split(/\s+/)) if (token) tokens.add(token)
  }

  parts.forEach(add)

  return [...tokens].join(' ')
}

/** The page a view renders: its URL as requested, the site's public origin, and analytics when it is on. */
export interface PageContext {
  url: URL
  site: URL
  analytics: { origin: string; websiteId: string } | null
}

let current: PageContext | null = null

/** The page being rendered; only inside `renderView`. */
export const currentPage = (): PageContext => {
  if (!current) throw new Error('currentPage() outside of renderView()')

  return current
}

/** Renders a view to a string with its page context; views are synchronous, so no render overlaps another. */
export const renderView = (context: PageContext, view: () => Child): string => {
  const previous = current

  current = context

  try {
    return renderChild(view())
  } finally {
    current = previous
  }
}

/** The props of a component that takes children. */
export interface WithChildren {
  children?: Child
}
