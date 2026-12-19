/**
 * The two kinds of route. A **page** is one URL: its `view` reads what it shows (the
 * database, the query, the posted form) and renders it, or answers with a `Response`
 * (a redirect, a 404); `actions` names the writes a form on this page may post
 * (`?_action=<name>`, `src/actions`). An **endpoint** answers with its own `Response`
 * (files, JSON, XML).
 */
import type { ActionName } from '../actions'

import type { Cookies } from './cookies'

/** What a posted form came to, for the page that renders the answer. */
export type Posted = { action: string; values: Record<string, string> } & (
  { ok: true; message: string } | { ok: false; status: number; error: string; fields: Record<string, string> }
)

export interface RequestContext {
  request: Request
  url: URL
  params: Record<string, string>
  cookies: Cookies
  /** The socket's peer; the visitor's address is `clientIp()` in server/ratelimit.ts. */
  clientAddress: string | undefined
  /** The site's public origin (`APP_URL`). */
  site: URL
  /** The response a page sends, as its `view` sets it. */
  status: number
  headers: Headers
  /** The answer to a form posted to this page, if any. */
  form?: Posted
  /** Set by a page after complete reads: its answer may enter the public route cache. */
  publicCache: boolean
}

export interface Page {
  kind: 'page'
  view(ctx: RequestContext): JSX.Element | Response | Promise<string | Response>
  /** The writes (`src/actions`) a form on this page may post. */
  actions: readonly ActionName[]
  /** Listed in the sitemap. */
  sitemap: boolean
}

export type Handler = (ctx: RequestContext) => Response | Promise<Response>

export interface Endpoint {
  kind: 'endpoint'
  GET?: Handler
  HEAD?: Handler
  POST?: Handler
}

export type Route = Page | Endpoint

export const page = (definition: { view: Page['view']; actions?: readonly ActionName[]; sitemap?: boolean }): Page => ({
  kind: 'page',
  view: definition.view,
  actions: definition.actions ?? [],
  sitemap: definition.sitemap ?? false,
})

export const endpoint = (handlers: Omit<Endpoint, 'kind'>): Endpoint => ({ kind: 'endpoint', ...handlers })

/** A redirect a route answers with (`302` unless given). */
export const redirect = (location: string, status = 302): Response => new Response(null, { status, headers: { Location: location } })

/** Plain text, never stored. */
export const plain = (body: string, status: number): Response =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })
