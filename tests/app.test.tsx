import { afterAll, beforeEach, expect, test } from 'bun:test'
import { z } from 'zod'

import { createApp } from '../src/http/app'
import { purgePublicCache } from '../src/http/cache'
import { InputError, parseForm } from '../src/http/forms'
import { json, page, redirect } from '../src/http/route'
import { currentPage } from '../src/lib/page'

let reads = 0

const app = createApp({
  routes: {
    '/': page(async (ctx) => {
      reads++
      ctx.publicCache = true

      return <p>read {await Promise.resolve(reads)}</p>
    }),
    '/event/:slug': page(({ params }) => (params.slug === 'alt' ? redirect('/event/neu') : <h1>{params.slug}</h1>)),
    '/health': { GET: () => new Response('ok') },
    '/wo': page(async () => {
      await Bun.sleep(5)

      return <p>{currentPage().url.pathname}</p>
    }),
    '/api/stimme': {
      async POST({ request }) {
        try {
          const { quote } = parseForm(await request.formData(), z.object({ quote: z.string().min(3, 'Zu kurz.') }))

          return json({ message: `Danke: ${quote}` })
        } catch (err) {
          if (err instanceof InputError) return json({ error: err.message, fields: err.fields }, 400)

          throw err
        }
      },
    },
    '/admin': page(() => <p>Übersicht</p>),
    '/admin/login': page(() => <p>Anmelden</p>),
    '/admin/api/termin/veroeffentlichen': { POST: () => json({ to: '/admin?ok=published' }) },
  },
  redirects: { '/events/:slug': '/event/:slug' },
  notFound: page(() => <p>Nicht gefunden</p>),
  backOffice: {
    owns: (path) => path === '/admin' || path.startsWith('/admin/'),
    loginPath: '/admin/login',
    signedIn: (cookies) => cookies.get('session') === 'ok',
  },
  files: { manifest: undefined, routes: (headers) => ({ '/robots.txt': new Response('User-agent: *', { headers: { ...headers, ETag: '"r"' } }) }) },
  site: new URL('https://example.test'),
  csp: "default-src 'self'",
  analytics: null,
})

const server = Bun.serve({ port: 0, ...app })
const origin = server.url.origin

afterAll(() => server.stop(true))

const get = (path: string, headers: Record<string, string> = {}) => fetch(`${origin}${path}`, { headers, redirect: 'manual' })
const post = (path: string, body: Record<string, string>, headers: Record<string, string> = {}) =>
  fetch(`${origin}${path}`, {
    method: 'POST',
    headers: { origin, accept: 'application/json', ...headers },
    body: new URLSearchParams(body),
    redirect: 'manual',
  })

beforeEach(() => purgePublicCache())

test('a page renders its view, with the security headers and the default cache policy', async () => {
  const response = await get('/event/abend')

  expect(response.status).toBe(200)
  expect(await response.text()).toBe('<!DOCTYPE html><h1>abend</h1>')
  expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8')
  expect(response.headers.get('content-security-policy')).toBe("default-src 'self'")
  expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  expect(response.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate')
  expect((await get('/event/alt')).headers.get('location')).toBe('/event/neu')
  expect((await get('/health')).status).toBe(200)
  expect((await fetch(`${origin}/health`, { method: 'HEAD' })).status).toBe(200)
})

test('a file is a static route with the security headers, revalidated by ETag', async () => {
  const file = await get('/robots.txt')

  expect(await file.text()).toBe('User-agent: *')
  expect(file.headers.get('x-frame-options')).toBe('DENY')
  expect((await get('/robots.txt', { 'if-none-match': '"r"' })).status).toBe(304)
})

test('a view knows its page across awaits, also when renders overlap', async () => {
  const [a, b] = await Promise.all([get('/wo?x=1'), get('/wo?x=2')])

  expect(await a.text()).toBe('<!DOCTYPE html><p>/wo</p>')
  expect(await b.text()).toBe('<!DOCTYPE html><p>/wo</p>')
  expect(() => currentPage()).toThrow()
})

test('unknown paths, trailing slashes and retired URLs', async () => {
  const missing = await get('/gibt-es-nicht')

  expect(missing.status).toBe(404)
  expect(await missing.text()).toContain('Nicht gefunden')
  expect(missing.headers.get('content-security-policy')).toBe("default-src 'self'")
  expect((await get('/event/abend/?x=1')).headers.get('location')).toBe('/event/abend?x=1')
  expect((await get('/events/abend')).headers.get('location')).toBe('/event/abend')
  expect((await get('/events/abend')).status).toBe(301)
})

test('a page that read completely is served from the route cache by path', async () => {
  const first = await get('/')
  const before = reads

  expect(first.headers.get('x-cache')).toBe('MISS')
  expect(await first.text()).toBe(`<!DOCTYPE html><p>read ${before}</p>`)

  const second = await get('/?nocache=1', { cookie: 'a=b' })

  expect(second.headers.get('x-cache')).toBe('HIT')
  expect(await second.text()).toBe(`<!DOCTYPE html><p>read ${before}</p>`)
  expect(reads).toBe(before)

  purgePublicCache()
  expect((await get('/')).headers.get('x-cache')).toBe('MISS')
  expect(reads).toBe(before + 1)
})

test('a write is a POST handler that answers JSON, never cached', async () => {
  const refused = await post('/api/stimme', { quote: 'x' })

  expect(refused.status).toBe(400)
  expect(refused.headers.get('cache-control')).toBe('private, no-store')
  expect(await refused.json()).toEqual({ error: 'Bitte prüfe die markierten Angaben.', fields: { quote: 'Zu kurz.' } })

  const done = await post('/api/stimme', { quote: 'Gut so' })

  expect(done.status).toBe(200)
  expect(await done.json()).toEqual({ message: 'Danke: Gut so' })
})

test('only from the site, and only where a handler takes it', async () => {
  expect((await post('/api/stimme', { quote: 'Gut so' }, { origin: 'https://evil.example' })).status).toBe(403)
  expect((await fetch(`${origin}/api/stimme`, { method: 'POST', body: new URLSearchParams({ quote: 'Gut so' }) })).status).toBe(403)
  expect((await post('/event/abend', {})).status).toBe(404)
  expect((await post('/_actions/event.publish', {})).status).toBe(404)
})

test('the back office asks for a session; its writes answer where to go next', async () => {
  const page = await get('/admin')

  expect(page.status).toBe(302)
  expect(page.headers.get('location')).toBe('/admin/login?weiter=%2Fadmin')
  expect(page.headers.get('cache-control')).toBe('private, no-store')
  expect((await get('/admin/login')).status).toBe(200)

  const refused = await post('/admin/api/termin/veroeffentlichen', {})

  expect(refused.status).toBe(401)
  expect(await refused.json()).toEqual({ error: 'Bitte melde dich an.' })

  const done = await post('/admin/api/termin/veroeffentlichen', {}, { cookie: 'session=ok' })

  expect(done.status).toBe(200)
  expect(await done.json()).toEqual({ to: '/admin?ok=published' })
  expect((await get('/admin', { cookie: 'session=ok' })).headers.get('cache-control')).toBe('private, no-store')
})
