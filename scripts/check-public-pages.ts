/**
 * Production HTML regression checks. Run after build, against server.ts or, with
 * `SERVER_BINARY`, the compiled executable; all data lives in a disposable site
 * (sandbox.ts).
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

import { config } from '../src/server/config'
import { cancelUrlFor } from '../src/server/cancel-link'
import { createSandbox } from './sandbox'

const sandbox = await createSandbox('pages')
const CANCEL_LINK_SECRET = 'pages-check-secret-of-at-least-32-characters'
const ADMIN_PASSWORD = 'pages-check-password'
/** The host's sign-in: basic auth, any user name. */
const HOST = `Basic ${btoa(`host:${ADMIN_PASSWORD}`)}`

// The links this script signs must verify on the server it starts.
config.CANCEL_LINK_SECRET = CANCEL_LINK_SECRET

/** A form sent to its write's handler by fetch (components/shared/Form.tsx), as a browser of the site sends it; redirects are read, not followed. */
const formPost = (origin: string, body: Record<string, string>, authorization?: string): RequestInit => ({
  method: 'POST',
  redirect: 'manual',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    Accept: 'application/json',
    Origin: origin,
    'Sec-Fetch-Site': 'same-origin',
    ...(authorization && { Authorization: authorization }),
  },
  body: new URLSearchParams(body),
})

/** What a write answered. */
interface Answer {
  to?: string
  message?: string
  error?: string
  fields?: Record<string, string>
}

/** The signed cancel link: GET shows, the write cancels once and sends back to the page, anything else is refused privately. */
async function checkCancelLink(origin: string): Promise<void> {
  const bogus = await fetch(`${origin}/anmeldung/absagen?token=forged.token`)
  const bogusHtml = await bogus.text()

  assert.equal(bogus.status, 404)
  assert.equal(bogus.headers.get('cache-control'), 'private, no-store')
  assert.match(bogusHtml, /noindex/)
  assert.match(bogusHtml, /Der Absagelink funktioniert nicht/)

  const link = new URL(await cancelUrlFor('cancel-me', '2099-01-01'))
  const page = await fetch(`${origin}${link.pathname}${link.search}`)
  const pageHtml = await page.text()

  assert.equal(page.status, 200)
  assert.equal(page.headers.get('referrer-policy'), 'no-referrer')
  assert.match(pageHtml, /Anmeldung absagen\?/)
  assert.match(pageHtml, /<form[^>]*action="\/api\/absage"/)
  assert.match(pageHtml, /data-form="cancel"/)

  /** Cancels by the link's token, then shows the page the write sends back to. */
  const cancel = async () => {
    const answer = (await fetch(`${origin}/api/absage`, formPost(origin, { token: link.searchParams.get('token')! })).then((r) => r.json())) as Answer

    assert(answer.to?.startsWith('/anmeldung/absagen?token='), 'back to the cancel page')

    return fetch(`${origin}${answer.to}`).then((r) => r.text())
  }

  assert.match(await cancel(), /Du hast abgesagt/)
  assert.match(await cancel(), /Der Platz wurde schon freigegeben/)
}

async function withServer(check: (origin: string) => Promise<void>): Promise<void> {
  const { origin, stop } = await sandbox.startServer({ CANCEL_LINK_SECRET, ADMIN_PASSWORD })

  try {
    await check(origin)
  } finally {
    await stop()
  }
}

async function readPage(origin: string, path: string, status = 200): Promise<string> {
  const response = await fetch(`${origin}${path}`)
  const html = await response.text()

  assert.equal(response.status, status, `${path}: expected ${status}`)
  assert.match(response.headers.get('cache-control') ?? '', status === 503 ? /no-store/ : /must-revalidate/)
  assert(!html.includes('as="fetch"'), `${path}: no client data preload`)
  assert(!html.includes('PRIVATE'), `${path}: unpublished data must stay private`)
  assert.match(html, /rel="stylesheet"/, 'Shared CSS should be cacheable')
  assert.match(html, /<script type="speculationrules">/, `${path}: prefetch through speculation rules`)
  assert(!/<script[^>]+src="[^"]*\/page\.[^"]+\.js"/.test(html), `${path}: no prefetch script`)

  return html
}

/** Headers every response carries. */
function checkHeaders(path: string, headers: Headers): string {
  const csp = headers.get('content-security-policy') ?? ''

  assert.equal(headers.get('x-content-type-options'), 'nosniff', path)
  assert.match(headers.get('referrer-policy') ?? '', /strict-origin-when-cross-origin|no-referrer/, path)
  assert.match(headers.get('permissions-policy') ?? '', /camera=\(\)/, path)
  assert.match(csp, /frame-ancestors 'none'/, path)

  return csp
}

/** The page CSP, a header whose script-src holds the hash of every inline script and never 'unsafe-inline'. */
async function checkSecurity(origin: string, path: string): Promise<void> {
  const response = await fetch(`${origin}${path}`, { redirect: 'manual' })
  const html = await response.text()
  const csp = checkHeaders(path, response.headers)

  if (!html.includes('<html')) return

  const policy = csp

  assert(policy, `${path}: page CSP`)
  assert.match(policy, /default-src 'self'/)
  assert(!/script-src[^;]*'unsafe-inline'/.test(policy), `${path}: no inline scripts allowed wholesale`)

  for (const script of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/ld\+json/.test(script[1])) continue

    const hash = `'sha256-${createHash('sha256').update(script[2]).digest('base64')}'`

    assert(policy.includes(hash), `${path}: inline script ${script[2].slice(0, 40)} lacks its hash`)
  }
}

/** The registration: a server-rendered form, sent to its handler, answered with JSON. */
async function checkRegistration(origin: string, eventId: string): Promise<void> {
  const page = await readPage(origin, '/event/testabend')

  assert.match(page, /<form[^>]*action="\/api\/anmeldung"/)
  assert.match(page, /data-form="register"/)
  assert.match(page, /Über den Link in der Mail kannst du bei Bedarf absagen\./)

  const post = (body: Record<string, string>) => fetch(`${origin}/api/anmeldung`, formPost(origin, body))

  const invalid = await post({ event_id: eventId, first_name: 'Ohne', last_name: '', email: 'kaputt' })

  assert.equal(invalid.status, 400)
  assert.equal(invalid.headers.get('cache-control'), 'private, no-store', 'an answer to a write is never cached')
  assert.equal(((await invalid.json()) as Answer).fields?.last_name, 'Bitte gib deinen Nachnamen an.')

  const valid = await post({
    event_id: eventId,
    first_name: 'Erst',
    last_name: 'Skript',
    email: 'script@example.invalid',
    privacy: 'on',
  })

  assert.equal(valid.status, 200)
  assert.match(((await valid.json()) as Answer).message ?? '', /Dein Platz ist reserviert, Erst\./)
}

/** The back office: closed without the password (basic auth), private, and working through its writes. */
async function checkAdmin(origin: string): Promise<void> {
  for (const path of ['/admin', '/admin/termine', '/admin/termine/open', '/admin/termine/open/teilnehmer.csv', '/admin/teilnehmer', '/admin/stimmen']) {
    const closed = await fetch(`${origin}${path}`, { redirect: 'manual' })

    assert.equal(closed.status, 401, `${path}: needs the password`)
    assert.match(closed.headers.get('www-authenticate') ?? '', /^Basic realm="Verwaltung"/)
    assert.equal(closed.headers.get('cache-control'), 'private, no-store')
    await closed.text()
  }

  const wrong = await fetch(`${origin}/admin`, { headers: { Authorization: `Basic ${btoa('host:wrong-password')}` } })

  assert.equal(wrong.status, 401, 'a wrong password is refused')
  await wrong.text()

  /** A host write, posted to its handler as its form does. */
  const act = (path: string, body: Record<string, string>, authorization = HOST) => fetch(`${origin}${path}`, formPost(origin, body, authorization))

  /** Where a write sends the browser next. */
  const next = async (response: Response | Promise<Response>) => ((await (await response).json()) as Answer).to ?? ''

  const anonymous = await act('/admin/api/termin/zurueckziehen', { id: 'open' }, '')

  assert.equal(anonymous.status, 401, 'no write without the password')
  assert.equal(((await anonymous.json()) as Answer).error, 'Bitte melde dich an.')
  assert.equal((await fetch(`${origin}/_actions/event.unpublish`, formPost(origin, { id: 'open' }))).status, 404, 'no write where there is no handler')
  assert.equal((await act('/event', { id: 'open' })).status, 404, 'nor on a public page')
  const get = (path: string) => fetch(`${origin}${path}`, { headers: { Authorization: HOST }, redirect: 'manual' })

  const overview = await get('/admin')
  const overviewHtml = await overview.text()

  assert.equal(overview.status, 200)
  assert.equal(overview.headers.get('cache-control'), 'private, no-store')
  assert.match(overviewHtml, /noindex/)
  assert.match(overviewHtml, /Nächster Abend/)
  assert.match(overviewHtml, /PRIVATE EVENT|1\. März 2099/, 'drafts are listed for the host')

  // A new evening: prefilled from the latest one; a refusal names the field; created as a draft, then published.
  const blank = await get('/admin/termine/neu').then((r) => r.text())

  assert.match(blank, /name="start_time"[^>]*value="19:00"|value="19:00"[^>]*name="start_time"/)
  const evening = { title: 'Neuer Abend', event_date: '2099-04-01', start_time: '19:00', end_time: '21:30', max_participants: '2', city: 'Straubing' }
  const refused = await act('/admin/api/termin/anlegen', { ...evening, event_date: '2099-02-30' })

  assert.equal(refused.status, 400)
  assert.equal(((await refused.json()) as Answer).fields?.event_date, 'Bitte wähle einen Tag.')
  const created = await next(act('/admin/api/termin/anlegen', evening))

  assert.match(created, /ok=created/)
  const eventPath = new URL(created, origin).pathname
  const eventId = eventPath.split('/').at(-1)!

  assert.equal((await fetch(`${origin}/event/neuer-abend-2099-04-01`, { redirect: 'manual' })).status, 302, 'a draft is not public')
  assert.match(await next(act('/admin/api/termin/veroeffentlichen', { id: eventId })), /ok=published/)
  assert.equal((await fetch(`${origin}/event/neuer-abend-2099-04-01`)).status, 200, 'published and live at once')

  // Seat someone by hand, then read the list and the CSV.
  const add = { event: eventId, first_name: 'Hand', last_name: 'Eingetragen', email: 'hand@example.invalid', phone: '0170 1234567' }

  assert.match(await next(act('/admin/api/anmeldung/anlegen', add)), /ok=seated/)
  const twice = await act('/admin/api/anmeldung/anlegen', add)

  assert.equal(twice.status, 409)
  assert.equal(((await twice.json()) as Answer).error, 'Diese Adresse ist für den Abend schon angemeldet.')
  const detail = await get(eventPath).then((r) => r.text())

  assert.match(detail, /Hand Eingetragen/)
  assert.match(detail, /href="tel:\+491701234567"/)
  assert.match(detail, /1 von 2 belegt/)
  const csv = await get(`${eventPath}/teilnehmer.csv`)

  assert.match(csv.headers.get('content-type') ?? '', /text\/csv/)
  assert.match(await csv.text(), /"Hand";"Eingetragen";"hand@example\.invalid"/)
  assert.match(await get('/admin/teilnehmer?q=hand').then((r) => r.text()), /Hand Eingetragen/)

  // Voices: publishing the waiting one puts it on the home page at once.
  assert.match(await get('/admin/stimmen').then((r) => r.text()), /PRIVATE QUOTE/)
  assert.match(await next(act('/admin/api/stimme/veroeffentlichen', { id: 'hidden' })), /ok=published-voice/)
  assert.match(await fetch(origin).then((r) => r.text()), /PRIVATE QUOTE/)
  assert.equal((await act('/admin/api/stimme/zurueckziehen', { id: 'hidden' })).status, 200)

  // Deleting the evening takes its list along.
  assert.match(await next(act('/admin/api/termin/loeschen', { id: eventId })), /ok=deleted/)
  assert.doesNotMatch(await get('/admin/teilnehmer').then((r) => r.text()), /Hand Eingetragen/)
}

/** The portrait and the stylesheet are hashed build files; nothing is transformed on request. */
async function checkAssets(origin: string, home: string): Promise<void> {
  const image = /<img[^>]+src="([^"]+)"/.exec(home)?.[1] ?? ''

  assert(image.startsWith('/assets/'), 'Home portrait must be a build asset, not /_image')
  const portrait = await fetch(new URL(image, origin))

  assert.equal(portrait.status, 200)
  assert.match(portrait.headers.get('cache-control') ?? '', /immutable/)
  await portrait.arrayBuffer()
  assert(!home.includes('/_image'), 'SSR pages must not use the on-demand image endpoint')
  assert.equal((await fetch(`${origin}/_image?href=${encodeURIComponent(image)}&w=300&f=webp`)).status, 404)

  const css = /rel="stylesheet"[^>]*href="([^"]+)"/.exec(home)?.[1] ?? /href="([^"]+)"[^>]*rel="stylesheet"/.exec(home)?.[1]

  assert(css, 'Shared CSS must be present')
  const asset = await fetch(new URL(css, origin))

  assert.match(asset.headers.get('cache-control') ?? '', /max-age=31536000.*immutable/)
  await asset.arrayBuffer()
  const etag = asset.headers.get('etag')

  assert(etag, 'static files carry an ETag')
  assert.equal((await fetch(new URL(css, origin), { headers: { 'If-None-Match': etag } })).status, 304)
}

try {
  // An empty database: an empty schedule.
  await withServer(async (origin) => {
    for (const path of ['/', '/event']) {
      const html = await readPage(origin, path)

      if (path === '/') {
        assert.doesNotMatch(html, /Platz reservieren/)
        assert.match(html, /Schreib, wie du den Abend erlebt hast/)
        assert.match(html, /Der Termin steht noch aus/)
        assert.match(html, /Für neue Termine eintragen/)
      } else {
        assert.match(html, /Der nächste Termin steht noch aus/)
        assert.match(html, /Termine per E-Mail erhalten/)
      }
    }
  })

  sandbox.seed({
    events: [
      { id: 'open', slug: 'testabend', day: '2099-01-01', seats: 8, city: 'Straubing', description: 'Ein Abend.\n\n- Ankommen\n- Runde' },
      { id: 'full', slug: 'voll', day: '2099-02-01', seats: 1 },
      { id: 'draft', slug: 'private', day: '2099-03-01', seats: 8, draft: true, title: 'PRIVATE EVENT' },
    ],
    registrations: [
      { id: 'cancel-me', event: 'open', first: 'Gast', last: 'Test', email: 'guest@example.invalid' },
      { id: 'seated', event: 'full', first: 'Sitz', last: 'Test', email: 'seat@example.invalid' },
    ],
    testimonials: [
      { id: 'approved', quote: 'Eine freigegebene Erfahrung.', name: 'Testteilnehmer' },
      { id: 'long', quote: 'Eine längere Erfahrung. '.repeat(25).trim() },
      { id: 'hidden', quote: 'PRIVATE QUOTE', draft: true },
    ],
  })

  await withServer(async (origin) => {
    const home = await readPage(origin, '/')

    // The page cache (hono/cache): keyed by the path, so a cookie or a query string neither
    // bypasses nor splits it; it keeps a page until a write empties it (checkRegistration).
    sandbox.exec(`UPDATE testimonials SET quote = 'Eine geänderte Erfahrung.' WHERE id = 'approved'`)

    for (const [url, init] of [
      [origin, {}],
      [origin, { headers: { Cookie: 'test=1' } }],
      [`${origin}/?nocache=${Date.now()}`, {}],
    ] as const) {
      assert.match(await fetch(url, init).then((r) => r.text()), /Eine freigegebene Erfahrung/, `${url}: from the page cache`)
    }

    const hot = await fetch(origin)

    assert.equal(hot.headers.get('content-length'), String((await hot.arrayBuffer()).byteLength), 'A cached page is served as bytes, not as a stream')
    const overview = await readPage(origin, '/event')

    assert.match(home, /<title>Männerkreis in Straubing \| Männerkreis Niederbayern<\/title>/)
    assert.match(overview, /<title>Männerkreis Straubing \| Termine und Anmeldung<\/title>/)
    assert.match(home, /1\. Januar 2099/)
    assert.match(home, /Platz reservieren/)
    assert.match(home, /Eine freigegebene Erfahrung/)
    // Every voice is read in full; nothing folds behind a click.
    assert.match(home, /(Eine längere Erfahrung\. ?){25}/)
    assert.doesNotMatch(home, /<details class="group\/quote"/)
    assert.match(overview, /data-state="full"/)
    assert.match(overview, /Ausgebucht/)
    assert.match(overview, /href="\/event\/testabend"/)

    await checkAssets(origin, home)

    for (const path of ['/', '/event', '/event/testabend', '/impressum', '/admin', '/favicon.svg']) {
      await checkSecurity(origin, path)
    }

    await checkCancelLink(origin)
    await checkRegistration(origin, 'open')
    assert.match(await fetch(origin).then((r) => r.text()), /Eine geänderte Erfahrung/, 'the sign-up emptied the page cache')

    // The calendar file iOS opens: a real URL, text/calendar, inline, linked from the page.
    const eventHtml = await fetch(`${origin}/event/testabend`).then((r) => r.text())

    assert.match(eventHtml, /href="\/api\/public\/events\/testabend\/ics"/)
    assert(!eventHtml.includes('data:text/calendar'), 'no data: link, iOS Safari cannot open it')
    const ics = await fetch(`${origin}/api/public/events/testabend/ics`)

    assert.equal(ics.status, 200)
    assert.equal(ics.headers.get('content-type'), 'text/calendar; charset=utf-8')
    assert.match(ics.headers.get('content-disposition') ?? '', /^inline; filename="maennerkreis-testabend\.ics"$/)
    assert.match(await ics.text(), /BEGIN:VEVENT[\s\S]*URL;VALUE=URI:https?:\/\/[^\r]+\/event\/testabend/)

    const flyer = await fetch(`${origin}/event/testabend/flyer`)

    assert.equal(flyer.status, 200)
    assert.equal(flyer.headers.get('content-type'), 'text/html; charset=UTF-8')
    assert.match(await flyer.text(), /<meta name="robots" content="noindex"\/>[\s\S]*Drucken oder als PDF sichern/)
    assert.match(eventHtml, /href="\/event\/testabend\/flyer"/)

    const nextFlyer = await fetch(`${origin}/flyer`, { redirect: 'manual' })

    assert.equal(nextFlyer.status, 302)
    assert.match(nextFlyer.headers.get('location') ?? '', /\/event\/testabend\/flyer$/)

    const oldFlyer = await fetch(`${origin}/event/testabend/flyer.pdf`, { redirect: 'manual' })

    assert.equal(oldFlyer.status, 301)
    assert.equal(oldFlyer.headers.get('location'), '/event/testabend/flyer')

    const missing = await fetch(`${origin}/api/public/events/private/ics`)

    assert.equal(missing.status, 404)
    assert.equal(missing.headers.get('cache-control'), 'no-store')
    assert.equal((await fetch(`${origin}/api/public/events`)).status, 404)

    for (const font of ['big-shoulders-display.woff2', 'public-sans.woff2']) {
      const response = await fetch(`${origin}/fonts/mail/${font}`, { headers: { Origin: 'https://listmonk.example' } })

      assert.equal(response.status, 200)
      assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
      assert.equal(response.headers.get('Content-Type'), 'font/woff2')
      assert((await response.arrayBuffer()).byteLength > 1000)
    }

    assert.equal((await fetch(`${origin}/fonts/mail/not-a-font.woff2`)).status, 404)
    assert.equal((await fetch(`${origin}/fonts/mail/cormorant-500.woff2`)).status, 404, 'the retired mail fonts are gone')
    assert.equal((await fetch(`${origin}/health`, { method: 'HEAD' })).status, 200)
    assert.match(eventHtml, /<p>Ein Abend\.<\/p><ul><li>Ankommen<\/li><li>Runde<\/li><\/ul>/, 'the description as paragraphs and a list')
    await checkAdmin(origin)

    const retired = await fetch(`${origin}/atemuebung`, { redirect: 'manual' })

    assert.equal(retired.status, 301)
    assert.equal(new URL(retired.headers.get('location') ?? '', origin).pathname, '/')
    const crossSite = {
      ...formPost(origin, {}),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://evil.example', 'Sec-Fetch-Site': 'cross-site' },
    }

    const register = `${origin}/api/anmeldung`

    assert.equal((await fetch(register, crossSite)).status, 403)
    assert.equal((await fetch(register, formPost(origin, {}))).status, 400, 'a same-site post must reach input validation')
    const redirect = await fetch(`${origin}/events`, { redirect: 'manual' })

    assert([301, 302, 308].includes(redirect.status))
    assert.match(redirect.headers.get('location') ?? '', /\/event$/)

    const sitemap = await fetch(`${origin}/sitemap.xml`).then((r) => r.text())

    const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname)

    assert(paths.includes('/'))
    assert(paths.includes('/event'))

    for (const path of ['/impressum', '/datenschutz', '/teile-deine-erfahrung']) {
      assert(paths.includes(path), `${path} is public and belongs in the sitemap`)
    }

    assert(!paths.some((path) => path.startsWith('/admin')))

    assert.match(sitemap, /\/event\/testabend<\/loc><lastmod>/)
    assert.doesNotMatch(sitemap, /\/event\/private</)

    for (const retired of ['/sitemap-index.xml', '/sitemap-0.xml', '/sitemap-events.xml']) {
      const moved = await fetch(`${origin}${retired}`, { redirect: 'manual' })

      assert.equal(moved.status, 301)
      assert.match(moved.headers.get('location') ?? '', /\/sitemap\.xml$/)
    }

    const islands = (html: string): number => html.match(/data-island=/g)?.length ?? 0

    console.info(
      `Public HTML: home ${Buffer.byteLength(home)} bytes (${islands(home)} client components), overview ${Buffer.byteLength(overview)} bytes (${islands(overview)}).`,
    )
  })

  // A malformed disposable database exercises unavailable-data states on a fresh server/cache.
  sandbox.breakTable('testimonials')

  await withServer(async (origin) => {
    const response = await fetch(origin)
    const html = await response.text()

    assert.equal(response.status, 200, 'A failed quote read must not hide available events')
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.match(html, /1\. Januar 2099/)
    assert.match(html, /Die Erfahrungsberichte laden gerade nicht/)
  })

  sandbox.breakTable('events')

  await withServer(async (origin) => {
    for (const path of ['/', '/event']) {
      const html = await readPage(origin, path, 503)

      assert.match(html, /Die Termine konnten gerade nicht geladen werden/)
      assert.match(html, /Seite neu laden/)
      assert.doesNotMatch(html, /Termin steht noch aus/)
    }
  })

  // A database the server cannot read fails the health probe instead of reporting ok.
  await withServer(async (origin) => {
    for (const method of ['GET', 'HEAD']) {
      const health = await fetch(`${origin}/health`, { method })

      assert.equal(health.status, 503, `${method} /health without a database`)
      assert.equal(health.headers.get('cache-control'), 'no-store')
    }
  })

  console.info('Public page checks passed: empty, scheduled, full, private, unavailable, images, sitemap, security and health.')
} finally {
  await sandbox.remove()
}
