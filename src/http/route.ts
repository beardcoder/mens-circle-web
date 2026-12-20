/**
 * A route is the handlers of one URL, by method. Bun.serve matches the path
 * (`:param`, `*`), the kernel (`http/app.ts`) wraps every handler. GET answers a page
 * (`page(view)`: the view reads and renders) or a file, JSON, XML; POST is a write
 * (`src/actions`), sent by fetch and answered with JSON.
 */
import type { CookieMap } from 'bun'

export interface RequestContext {
  request: Request
  url: URL
  params: Record<string, string>
  /** Bun's cookie map: what is set or deleted on it reaches the response. */
  cookies: CookieMap
  /** The socket's peer; the visitor's address is `clientIp()` in server/ratelimit.ts. */
  clientAddress: string | undefined
  /** The site's public origin (`APP_URL`). */
  site: URL
  /** The status a page answers with, as its view sets it. */
  status: number
  headers: Headers
  /** Set by a page after complete reads: its answer may enter the public route cache. */
  publicCache: boolean
}

export type Handler = (ctx: RequestContext) => Response | Promise<Response>

export interface Route {
  GET?: Handler
  POST?: Handler
}

type View = (ctx: RequestContext) => JSX.Element | Response | Promise<string | Response>

/** A page: its view reads what it shows and renders it, or answers with a `Response` (a redirect, a 404). */
export const page = (view: View): Route => ({
  async GET(ctx) {
    const out = await view(ctx)

    if (out instanceof Response) return out

    ctx.headers.set('Content-Type', 'text/html; charset=utf-8')

    return new Response(`<!DOCTYPE html>${out}`, { status: ctx.status, headers: ctx.headers })
  },
})

/** A redirect a route answers with (`302` unless given). */
export const redirect = (location: string, status = 302): Response => new Response(null, { status, headers: { Location: location } })

/** Plain text, never stored. */
export const plain = (body: string, status: number): Response =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })

/** The answer to a write: JSON, never stored. */
export const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
