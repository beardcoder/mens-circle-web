/**
 * The site as Bun.serve options (`routes`, `fetch`, `error`): server.ts serves them,
 * tests serve them on a free port. Bun matches the path; every handler runs wrapped:
 * a write from another origin is refused, the back office asks for its session, a
 * public GET may come from the route cache, and every answer leaves with the security
 * headers and a cache policy. Files are static routes; whatever no route matches
 * (a trailing slash, an unknown path) reaches `fetch`.
 */
import type { BunRequest, Server } from 'bun'

import { cacheControlForRoute } from '@lib/cache-policy'
import { type PageContext, withPage } from '@lib/page'

import { type CacheState, cached, currentGeneration, refreshOnce, store, toResponse } from './cache'
import { type Handler, plain, redirect, type RequestContext, type Route } from './route'
import { crossSiteWrite, securityHeaders } from './security'
import type { StaticFiles } from './static'

export interface AppOptions {
  routes: Record<string, Route>
  /** Retired paths → their new place (`:param` carried over), answered with 301. */
  redirects: Record<string, string>
  /** The page every unknown path renders, with status 404. */
  notFound: Route
  /** The back office: its paths, its sign-in page, and whether the request carries a session. */
  backOffice: { owns: (pathname: string) => boolean; loginPath: string; signedIn: (cookies: RequestContext['cookies']) => boolean }
  files: StaticFiles
  site: URL
  csp: string
  analytics: PageContext['analytics']
}

const PRIVATE = 'private, no-store'

export const createApp = (options: AppOptions) => {
  const security = securityHeaders(options.csp)

  const context = (request: Request, server: Server<undefined> | undefined): RequestContext => ({
    request,
    url: new URL(request.url),
    params: (request as BunRequest).params ?? {},
    cookies: (request as BunRequest).cookies ?? new Bun.CookieMap(request.headers.get('cookie') ?? ''),
    clientAddress: server?.requestIP(request)?.address,
    site: options.site,
    status: 200,
    headers: new Headers(),
    publicCache: false,
  })

  /** Everything under /admin but the sign-in itself needs a session: a page asks for it, a write is refused. */
  const door = ({ request, url, cookies }: RequestContext): Response | undefined => {
    const { backOffice } = options

    if (!backOffice.owns(url.pathname) || url.pathname === backOffice.loginPath || backOffice.signedIn(cookies)) return undefined

    if (request.method !== 'GET' && request.method !== 'HEAD')
      return Response.json({ error: 'Bitte melde dich an.' }, { status: 401, headers: { 'Cache-Control': PRIVATE } })

    return new Response(null, {
      status: 302,
      headers: { Location: `${backOffice.loginPath}?weiter=${encodeURIComponent(url.pathname)}`, 'Cache-Control': PRIVATE },
    })
  }

  /** A GET a route may answer from the route cache, refreshed in the background once stale. */
  const fromCache = async (handler: Handler, ctx: RequestContext, again: () => RequestContext): Promise<Response> => {
    const path = ctx.url.pathname
    const head = ctx.request.method === 'HEAD'
    const hit = cached(path)

    const fill = async (current: RequestContext, state: CacheState): Promise<Response> => {
      const since = currentGeneration()
      const response = await handler(current)

      if (!current.publicCache || response.status !== 200) return response

      return toResponse(await store(path, response, since), state, head)
    }

    if (!hit) return fill(ctx, 'MISS')

    if (hit.state === 'STALE') refreshOnce(path, async () => void (await fill(again(), 'MISS')))

    return toResponse(hit.entry, hit.state, head)
  }

  /** The security headers and the default cache policy onto whatever the route answered. */
  const finish = (response: Response, pathname: string): Response => {
    const headers = new Headers(response.headers)

    for (const [name, value] of Object.entries(security)) {
      if (!headers.has(name)) headers.set(name, value)
    }

    if (!headers.has('Cache-Control')) headers.set('Cache-Control', cacheControlForRoute(pathname))

    return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
  }

  const wrap =
    (handler: Handler) =>
    async (request: Request, server?: Server<undefined>): Promise<Response> => {
      const ctx = context(request, server)
      const { pathname } = ctx.url

      try {
        const answer = (): Response | Promise<Response> => {
          if (crossSiteWrite(request, options.site)) return plain('Cross-site POST form submissions are forbidden', 403)

          const closed = door(ctx)

          if (closed) return closed

          if (request.method === 'GET' || request.method === 'HEAD') return fromCache(handler, ctx, () => context(request, server))

          return handler(ctx)
        }

        return finish(await withPage({ url: ctx.url, site: ctx.site, analytics: options.analytics }, answer), pathname)
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`[server] ${request.method} ${pathname} failed`, err)

        return finish(plain('Internal Server Error', 500), pathname)
      }
    }

  /** What no route matches: a trailing slash goes to the path without one, anything else is the 404 page. */
  const unmatched = wrap(async (ctx) => {
    const { pathname, search } = ctx.url

    if (pathname.length > 1 && pathname.endsWith('/')) return redirect(`${pathname.replace(/\/+$/, '') || '/'}${search}`, 301)

    if (ctx.request.method !== 'GET' && ctx.request.method !== 'HEAD') return plain('Not found', 404)

    ctx.status = 404

    return options.notFound.GET!(ctx)
  })

  const routes: Record<string, unknown> = { ...options.files.routes(security) }

  for (const [from, to] of Object.entries(options.redirects)) {
    routes[from] = wrap(({ params }) =>
      redirect(
        to.replace(/:(\w+)/g, (_, name: string) => encodeURIComponent(params[name] ?? '')),
        301,
      ),
    )
  }

  for (const [path, route] of Object.entries(options.routes)) {
    routes[path] = Object.fromEntries(Object.entries(route).map(([method, handler]) => [method, wrap(handler)]))
  }

  return {
    routes: routes as Record<string, Response>,
    fetch: unmatched,
    error(error: Error): Response {
      // eslint-disable-next-line no-console
      console.error(error)

      return plain('Internal Server Error', 500)
    },
  }
}

export type App = ReturnType<typeof createApp>
