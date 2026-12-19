import { beforeEach, expect, test } from 'bun:test'
import { z } from 'zod'

import { type Action, createApp } from '../src/http/app'
import { purgePublicCache } from '../src/http/cache'
import { parseForm } from '../src/http/forms'
import { endpoint, page, redirect } from '../src/http/route'
import { currentPage } from '../src/lib/page'

class Refused extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

let reads = 0

const actions: Record<string, Action> = {
  'testimonial.submit': {
    async run(form) {
      const { quote } = parseForm(form, z.object({ quote: z.string().min(3, 'Zu kurz.') }))

      if (quote === 'nein') throw new Refused('Gerade nicht.', 409)

      return { message: `Danke: ${quote}` }
    },
  },
  'event.publish': { run: async () => ({ to: '/admin?ok=published' }) },
}

const app = createApp({
  routes: {
    '/': page({
      view: async (ctx) => {
        reads++
        ctx.publicCache = true

        return <p>read {await Promise.resolve(reads)}</p>
      },
    }),
    '/stimme': page({
      view: ({ form }) => (
        <form method="post">
          <input name="quote" value={form?.values.quote} />
          {form && !form.ok && <p role="alert">{form.fields.quote ?? form.error}</p>}
          {form?.ok && <p>{form.message}</p>}
        </form>
      ),
      actions: ['testimonial.submit'],
    }),
    '/event/:slug': page({ view: ({ params }) => (params.slug === 'alt' ? redirect('/event/neu') : <h1>{params.slug}</h1>) }),
    '/health': endpoint({ GET: () => new Response('ok') }),
    '/wo': page({
      view: async () => {
        await Bun.sleep(5)

        return <p>{currentPage().url.pathname}</p>
      },
    }),
    '/admin': page({ view: () => <p>Übersicht</p>, actions: ['event.publish'] }),
    '/admin/login': page({ view: () => <p>Anmelden</p> }),
  },
  redirects: { '/events/:slug': '/event/:slug' },
  notFound: page({ view: () => <p>Nicht gefunden</p> }),
  action: (name) => actions[name],
  isRefusal: (error): error is Refused => error instanceof Refused,
  backOffice: {
    owns: (path) => path === '/admin' || path.startsWith('/admin/'),
    loginPath: '/admin/login',
    signedIn: (cookies) => cookies.get('session')?.value === 'ok',
  },
  files: { serve: () => undefined, manifest: undefined },
  site: new URL('https://example.test'),
  csp: "default-src 'self'",
  analytics: null,
})

const origin = 'https://example.test'
const get = (path: string, headers: Record<string, string> = {}) => app.fetch(new Request(`${origin}${path}`, { headers }))
const post = (path: string, body: Record<string, string>, headers: Record<string, string> = {}) =>
  app.fetch(new Request(`${origin}${path}`, { method: 'POST', headers: { origin, ...headers }, body: new URLSearchParams(body) }))

beforeEach(() => purgePublicCache())

test('a page renders its view model, with the security headers and the default cache policy', async () => {
  const response = await get('/event/abend')

  expect(response.status).toBe(200)
  expect(await response.text()).toBe('<!DOCTYPE html><h1>abend</h1>')
  expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8')
  expect(response.headers.get('content-security-policy')).toBe("default-src 'self'")
  expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  expect(response.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate')
  expect((await get('/event/alt')).headers.get('location')).toBe('/event/neu')
  expect((await get('/health')).status).toBe(200)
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

test('a posted form: the page renders the answer, refused or not, never cached', async () => {
  const refused = await post('/stimme?_action=testimonial.submit', { quote: '<b' })

  expect(refused.status).toBe(400)
  expect(refused.headers.get('cache-control')).toBe('private, no-store')
  expect(await refused.text()).toBe('<!DOCTYPE html><form method="post"><input name="quote" value="<b"/><p role="alert">Zu kurz.</p></form>')

  const conflict = await post('/stimme?_action=testimonial.submit', { quote: 'nein' })

  expect(conflict.status).toBe(409)
  expect(await conflict.text()).toContain('Gerade nicht.')

  const done = await post('/stimme?_action=testimonial.submit', { quote: 'Gut so' })

  expect(done.status).toBe(200)
  expect(await done.text()).toContain('<p>Danke: Gut so</p>')
})

test('a form sent by script gets JSON', async () => {
  const json = { accept: 'application/json' }
  const refused = await post('/stimme?_action=testimonial.submit', { quote: 'x' }, json)

  expect(refused.status).toBe(400)
  expect(await refused.json()).toEqual({ error: 'Bitte prüfe die markierten Angaben.', fields: { quote: 'Zu kurz.' } })

  const done = await post('/stimme?_action=testimonial.submit', { quote: 'Gut so' }, json)

  expect(await done.json()).toEqual({ message: 'Danke: Gut so' })
})

test('only the actions a page lists, and only from the site', async () => {
  expect((await post('/stimme?_action=event.publish', {})).status).toBe(404)
  expect((await post('/stimme', { quote: 'Gut so' })).status).toBe(404)
  expect((await post('/stimme?_action=testimonial.submit', { quote: 'Gut so' }, { origin: 'https://evil.example' })).status).toBe(403)
  expect((await app.fetch(new Request(`${origin}/stimme?_action=testimonial.submit`, { method: 'POST', body: 'quote=Gut' }))).status).toBe(403)
})

test('the back office asks for a session; its writes redirect after the post', async () => {
  const page = await get('/admin')

  expect(page.status).toBe(302)
  expect(page.headers.get('location')).toBe('/admin/login?weiter=%2Fadmin')
  expect(page.headers.get('cache-control')).toBe('private, no-store')
  expect((await get('/admin/login')).status).toBe(200)
  expect((await post('/admin?_action=event.publish', {})).status).toBe(401)

  const done = await post('/admin?_action=event.publish', {}, { cookie: 'session=ok' })

  expect(done.status).toBe(303)
  expect(done.headers.get('location')).toBe('/admin?ok=published')
  expect((await get('/admin', { cookie: 'session=ok' })).headers.get('cache-control')).toBe('private, no-store')
})
