import { raw } from 'hono/html'
import type { PropsWithChildren } from 'hono/jsx'

import { cx } from '@lib/ui'

/**
 * Shared typography for inline page content and HTML from the admin: paragraphs, links, lists,
 * subheadings, quotes and tables, on the reading measure. Element styles are
 * descendant variants, for both children and HTML strings.
 */
interface Props extends PropsWithChildren {
  /** Markup made here from plain text (`textToHtml`, lib/text.ts), already escaped. */
  html?: string
  /** `measure` a line of running text (~62 characters); `column` the wider reading column of the legal pages. */
  width?: 'measure' | 'column'
  class?: string
}

const WIDTHS = { measure: 'max-w-measure', column: 'max-w-column' } as const

const PROSE = [
  'text-md text-fg [&_h2]:wrap-anywhere [&_h2]:hyphens-auto [&_h3]:wrap-anywhere [&_h3]:hyphens-auto',
  '[&_p]:mb-[1.15em] [&_p:last-child]:mb-0',
  '[&_a]:text-link [&_a]:underline [&_a]:decoration-2 [&_a]:underline-offset-[0.2em] [&_a:hover]:decoration-[3px]',
  '[&_strong]:font-bold [&_strong]:text-fg',
  '[&_h2]:mt-12 [&_h2]:mb-4 [&_h2]:border-t-2 [&_h2]:border-line-bold [&_h2]:pt-4 [&_h2]:text-[clamp(2rem,3.6vw,2.75rem)] [&_h2]:leading-none [&_h2]:text-fg [&_h2:first-child]:mt-0 [&_h2:first-child]:border-t-0 [&_h2:first-child]:pt-0',
  '[&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:font-sans [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-fg [&_h3:first-child]:mt-0',
  '[&_ul]:mb-[1.15em] [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-[1.15em] [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-2 [&_li]:pl-1 [&_li::marker]:text-fg-muted',
  '[&_blockquote]:my-8 [&_blockquote]:border-l-6 [&_blockquote]:border-accent [&_blockquote]:pl-5 [&_blockquote]:font-display [&_blockquote]:font-extrabold [&_blockquote]:text-quote [&_blockquote]:text-fg',
  '[&_table]:my-6 [&_table]:w-full [&_td]:border-b [&_td]:border-line [&_td]:px-3 [&_td]:py-2 [&_td]:text-sm [&_th]:border-b [&_th]:border-line [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-sm [&_th]:font-bold [&_th]:text-fg',
]

export default function Prose({ html, width = 'measure', class: className, children }: Props) {
  const classes = cx(WIDTHS[width], PROSE, className)

  return <div class={classes}>{html === undefined ? children : raw(html)}</div>
}
