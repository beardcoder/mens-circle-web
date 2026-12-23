/**
 * The app as Hono serves it (src/app.tsx), through `app.request`: headers, the page
 * cache, the files of public/, retired URLs, the writes and the back office's door.
 */
import { beforeEach, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { contextStorage } from 'hono/context-storage'

import app from '../src/app'
import { currentPage } from '../src/lib/page'
import { config } from '../src/server/config'
import { db, openDatabase, useDatabase } from '../src/server/db/client'
import { events, testimonials } from '../src/server/db/schema'
import { useMailTransport } from '../src/server/mailer'

config.ADMIN_PASSWORD = 'app-test-password-1234'
config.CANCEL_LINK_SECRET = 'app-test-secret-of-at-least-32-characters'

const origin = new URL(config.APP_URL).origin
const HOST = `Basic ${btoa(`host:${config.ADMIN_PASSWORD}`)}`
let peer = 0

/** Bun's server as Hono sees it: every request from an address of its own, so no rate limit is reached. */
const server = () => {
  const address = `10.1.0.${++peer}`

  return { requestIP: () => ({ address, family: 'IPv4', port: 40000 }) }
}

const get = async (path: string, headers: Record<string, string> = {}) => app.request(path, { headers }, server())

const post = async (path: string, body: Record<string, string>, headers: Record<string, string> = {}) =>
  app.request(path, { method: 'POST', headers: { origin, ...headers }, body: new URLSearchParams(body) }, server())

beforeEach(async () => {
  useDatabase(openDatabase(':memory:'))
  useMailTransport(async () => undefined)
  // Every test starts from an empty page cache.
  await caches.delete('pages')
})

test('a page renders in the site layout, with the security headers and the default cache policy', async () => {
  const response = await get('/impressum')
  const html = await response.text()

  expect(response.status).toBe(200)
  expect(html).toStartWith('<!DOCTYPE html>')
  expect(html).toContain('<title>Impressum')
  expect(response.headers.get('content-type')).toBe('text/html; charset=UTF-8')
  expect(response.headers.get('content-security-policy')).toContain("default-src 'self'")
  expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
  expect(response.headers.get('content-security-policy')).not.toMatch(/script-src[^;]*'unsafe-inline'/)
  expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  expect(response.headers.get('x-frame-options')).toBe('DENY')
  expect(response.headers.get('permissions-policy')).toContain('camera=()')
  expect(response.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate')
  expect(response.headers.get('etag')).toBeTruthy()
  expect((await app.request('/health', { method: 'HEAD' })).status).toBe(200)
})

test('a file of public/ is revalidated by ETag', async () => {
  const file = await get('/robots.txt')

  expect(await file.text()).toContain('User-agent')
  expect(file.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate')
  expect(file.headers.get('x-content-type-options')).toBe('nosniff')
  expect((await get('/robots.txt', { 'if-none-match': file.headers.get('etag')! })).status).toBe(304)
})

test('a view knows its page across awaits, also when renders overlap', async () => {
  const probe = new Hono().use(contextStorage()).get('/wo', async (c) => {
    await Bun.sleep(5)

    return c.text(`${currentPage().url.pathname}${currentPage().url.search}`)
  })
  const [a, b] = await Promise.all([probe.request('/wo?x=1'), probe.request('/wo?x=2')])

  expect(await a.text()).toBe('/wo?x=1')
  expect(await b.text()).toBe('/wo?x=2')
  expect(() => currentPage()).toThrow()
})

test('unknown paths, trailing slashes and retired URLs', async () => {
  const missing = await get('/gibt-es-nicht')

  expect(missing.status).toBe(404)
  expect(await missing.text()).toContain('noindex')
  expect(missing.headers.get('content-security-policy')).toContain("default-src 'self'")
  const slash = new URL((await get('/impressum/?x=1')).headers.get('location')!)

  expect(`${slash.pathname}${slash.search}`).toBe('/impressum?x=1')

  const retired = await get('/events/abend')

  expect(retired.status).toBe(301)
  expect(retired.headers.get('location')).toBe('/event/abend')
})

test('a public page stays in the page cache, by path, until a write is accepted', async () => {
  db().insert(testimonials).values({ id: 'v', quote: 'Die erste Fassung.', is_published: true, published_at: new Date().toISOString() }).run()
  expect(await (await get('/')).text()).toContain('Die erste Fassung.')

  db().update(testimonials).set({ quote: 'Die zweite Fassung.' }).where(eq(testimonials.id, 'v')).run()
  expect(await (await get('/?nocache=1', { cookie: 'a=b' })).text()).toContain('Die erste Fassung.')

  // A refused write leaves the cache alone, an accepted one empties it.
  expect((await post('/api/stimme', { quote: 'x' })).status).toBe(400)
  expect(await (await get('/')).text()).toContain('Die erste Fassung.')
  expect((await post('/api/stimme', { quote: 'Ein ehrlicher Abend unter Männern.', privacy: 'on' })).status).toBe(200)
  expect(await (await get('/')).text()).toContain('Die zweite Fassung.')
})

test('a write answers JSON, never cached', async () => {
  const refused = await post('/api/stimme', { quote: 'x' })

  expect(refused.status).toBe(400)
  expect(refused.headers.get('cache-control')).toBe('private, no-store')
  expect(await refused.json()).toMatchObject({
    error: 'Bitte prüfe die markierten Angaben.',
    fields: { privacy: expect.any(String), quote: expect.any(String) },
  })

  const done = await post('/api/stimme', { quote: 'Ein ehrlicher Abend unter Männern.', privacy: 'on' })

  expect(done.status).toBe(200)
  expect(done.headers.get('cache-control')).toBe('private, no-store')
  expect(await done.json()).toEqual({ message: expect.any(String) })
})

test('only from the site, and only where a handler takes it', async () => {
  expect((await post('/api/stimme', { quote: 'Gut so' }, { origin: 'https://evil.example' })).status).toBe(403)
  expect((await app.request('/api/stimme', { method: 'POST', body: new URLSearchParams({ quote: 'Gut so' }) })).status).toBe(403)
  expect((await post('/event/abend', {})).status).toBe(404)
  expect((await post('/_actions/event.publish', {})).status).toBe(404)
})

test('the back office asks for the password; its writes answer where to go next', async () => {
  const closed = await get('/admin')

  expect(closed.status).toBe(401)
  expect(closed.headers.get('www-authenticate')).toBe('Basic realm="Verwaltung"')
  expect(closed.headers.get('cache-control')).toBe('private, no-store')
  expect((await get('/admin', { authorization: `Basic ${btoa('host:falsch')}` })).status).toBe(401)

  const refused = await post('/admin/api/termin/veroeffentlichen', { id: 'x' })

  expect(refused.status).toBe(401)
  expect(await refused.json()).toEqual({ error: 'Bitte melde dich an.', fields: {} })

  const open = await get('/admin', { authorization: HOST })

  expect(open.status).toBe(200)
  expect(open.headers.get('cache-control')).toBe('private, no-store')
  expect(await open.text()).toContain('noindex')

  const gone = await post('/admin/api/termin/veroeffentlichen', { id: 'x' }, { authorization: HOST })

  expect(gone.status).toBe(404)
  expect(await gone.json()).toEqual({ error: 'Diesen Termin gibt es nicht mehr.', fields: {} })

  const created = await post(
    '/admin/api/termin/anlegen',
    { title: 'Abend', event_date: '2099-04-01', start_time: '19:00', max_participants: '8' },
    { authorization: HOST },
  )

  expect(await created.json()).toEqual({ to: expect.stringMatching(/^\/admin\/termine\/[\w-]+\?ok=created$/) })
})

test('the text of an evening cannot leave its JSON-LD script', async () => {
  const breakout = '</script><script>alert(1)</script>'

  db()
    .insert(events)
    .values({ title: `Abend ${breakout}`, slug: 'ausbruch', description: breakout, event_date: '2099-01-01', start_time: '19:00', is_published: true })
    .run()

  const html = await (await get('/event/ausbruch')).text()

  expect(html).toContain('application/ld+json')
  expect(html).not.toContain('<script>alert(1)')
})

test('a fixed path wins over the pattern beside it, and the folder middleware guards both', async () => {
  db().insert(events).values({ id: 'abend', title: 'Männerkreis', slug: 'abend', event_date: '2099-01-01', start_time: '19:00', is_published: true }).run()

  const fresh = await get('/admin/termine/neu', { authorization: HOST })
  const known = await get('/admin/termine/abend', { authorization: HOST })

  expect(await fresh.text()).toContain('<title>Neuer Termin')
  expect(await known.text()).toContain('Donnerstag, 1. Januar 2099')
  expect((await get('/admin/termine/neu')).status).toBe(401)
  expect((await get('/admin')).status).toBe(401)
})

test('the flyer of an evening is a page to print, out of the index', async () => {
  db()
    .insert(events)
    .values({
      title: 'Männerkreis',
      slug: 'flyerabend',
      event_date: '2099-01-01',
      start_time: '19:00',
      end_time: '21:30',
      location: 'Gemeindehaus',
      street: 'Am Platz 1',
      postal_code: '94315',
      city: 'Straubing',
      is_published: true,
    })
    .run()

  const flyer = await get('/event/flyerabend/flyer')
  const html = await flyer.text()

  expect(flyer.status).toBe(200)
  expect(html).toStartWith('<!DOCTYPE html>')
  expect(html).toContain('<meta name="robots" content="noindex"/>')
  expect(html).toContain('Donnerstag, 1. Januar 2099')
  expect(html).toContain('Am Platz 1, 94315 Straubing')
  expect(html).toContain('/event/flyerabend</span>')
  expect((await get('/event/keiner/flyer')).status).toBe(404)

  const old = await get('/event/flyerabend/flyer.pdf')

  expect(old.status).toBe(301)
  expect(old.headers.get('location')).toBe('/event/flyerabend/flyer')
  expect((await get('/flyer')).headers.get('location')).toBe('/event/flyerabend/flyer')
})
