/** Regression guard for the 403 that broke every Anmeldung in production: "Cross-site POST form submissions are forbidden". */
import { afterAll, expect, test } from 'bun:test'

// Deep imports: these two modules are the code that decides, and Astro exports neither.
import { isForbiddenCrossOriginRequest } from '../../node_modules/astro/dist/core/app/origin-check.js'
import { validateForwardedHeaders } from '../../node_modules/astro/dist/core/app/validate-headers.js'

type AllowedDomains = Array<{ hostname?: string; protocol?: string }>

const siteUrl = process.env.PUBLIC_SITE_URL

afterAll(() => {
  if (siteUrl === undefined) delete process.env.PUBLIC_SITE_URL
  else process.env.PUBLIC_SITE_URL = siteUrl
})

/**
 * astro.config.mjs reads PUBLIC_SITE_URL when it is evaluated; the query string makes Bun
 * evaluate it afresh per scenario. `undefined` leaves the variable unset (a clean checkout, CI).
 */
async function configFor(scenario: string, url: string | undefined) {
  if (url === undefined) delete process.env.PUBLIC_SITE_URL
  else process.env.PUBLIC_SITE_URL = url

  const config = (await import(`../../astro.config.mjs?${scenario}`)).default

  // `checkOrigin` defaults to true; an explicit `false` would be the wrong fix.
  expect(config.security?.checkOrigin).toBeUndefined()

  return (config.security?.allowedDomains ?? []) as AllowedDomains
}

/** What Astro does per request: build the URL from the (plain HTTP) request, then let the forwarded headers correct it if `allowedDomains` permits. */
function rejects(host: string, headers: Record<string, string>, domains: AllowedDomains): boolean {
  const request = new Request(`http://${host}/_actions/registration.register`, {
    method: 'POST',
    headers: { 'content-type': 'multipart/form-data; boundary=x', ...headers },
    body: 'x',
  })
  const url = new URL(request.url)
  const forwarded = validateForwardedHeaders(
    headers['x-forwarded-proto'],
    headers['x-forwarded-host'],
    undefined,
    domains,
    // What the server would use without the forwarded headers (Astro 7.4.11+).
    { protocol: url.protocol.slice(0, -1), host: url.hostname },
  )

  if (forwarded.protocol) url.protocol = `${forwarded.protocol}:`

  if (forwarded.host) url.hostname = forwarded.host

  return isForbiddenCrossOriginRequest(request, url, false)
}

/** Behind the TLS proxy, same-site form POSTs must pass Astro's origin check. */
function expectProxiedPosts(host: string, domains: AllowedDomains): void {
  /** The proxy's own headers, as Traefik sends them in front of this app. */
  const proxied = { 'x-forwarded-proto': 'https', 'x-forwarded-host': host }

  // A form POST behind the TLS-terminating proxy is accepted.
  expect(rejects(host, { origin: `https://${host}`, ...proxied }, domains)).toBe(false)
  // Without allowedDomains the forwarded protocol is ignored: the shipped bug.
  expect(rejects(host, { origin: `https://${host}`, ...proxied }, [])).toBe(true)

  // A genuine cross-site POST is still forbidden: by its Origin, and in modern
  // browsers by Sec-Fetch-Site, which Astro reads first (since 7.3.6).
  expect(rejects(host, { origin: 'https://evil.example', ...proxied }, domains)).toBe(true)
  expect(rejects(host, { 'sec-fetch-site': 'cross-site', origin: 'https://evil.example', ...proxied }, domains)).toBe(true)
  expect(rejects(host, { 'sec-fetch-site': 'cross-site', ...proxied }, domains)).toBe(true)
  // A modern browser's own form POST passes on Sec-Fetch-Site.
  expect(rejects(host, { 'sec-fetch-site': 'same-origin', origin: `https://${host}`, ...proxied }, domains)).toBe(false)
  // Neither header: not a browser, so no cross-site forgery to stop; Astro lets
  // it through since 7.3.6, and so may this app.
  expect(rejects(host, { ...proxied }, domains)).toBe(false)

  // A spoofed x-forwarded-host is ignored, not trusted: this is what keeps
  // host-header injection out once allowedDomains is in play.
  expect(rejects(host, { origin: 'https://evil.example', 'x-forwarded-proto': 'https', 'x-forwarded-host': 'evil.example' }, domains)).toBe(true)
}

test('forwarded origin: no PUBLIC_SITE_URL trusts the production domain', async () => {
  const domains = await configFor('default', undefined)

  expect(domains).toEqual([{ hostname: 'mens-circle.de', protocol: 'https' }])
  expectProxiedPosts('mens-circle.de', domains)
})

// Pins the derivation itself: the config has to follow PUBLIC_SITE_URL, not a literal someone typed twice.
test('forwarded origin: a custom domain is the one trusted', async () => {
  const domains = await configFor('custom-domain', 'https://kreis.example.org')

  expect(domains).toEqual([{ hostname: 'kreis.example.org', protocol: 'https' }])
  expectProxiedPosts('kreis.example.org', domains)
})

// A plain-http localhost URL, which is what `.env` carries while someone runs the site locally.
test('forwarded origin: a local http URL does not trust the production domain', async () => {
  const domains = await configFor('local-http', 'http://localhost:4321')

  expect(domains).toEqual([{ hostname: 'localhost', protocol: 'http' }])
  expect(rejects('mens-circle.de', { origin: 'https://mens-circle.de' }, domains)).toBe(true)
})
