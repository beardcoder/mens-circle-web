/** Regression guard for the 403 that once broke every Anmeldung in production: "Cross-site POST form submissions are forbidden". */
import { expect, test } from 'bun:test'
import { Hono } from 'hono'

import { sameSiteWrites } from '../src/security'

const site = new URL('https://mens-circle.de')
const app = new Hono().use(sameSiteWrites(site)).all('/api/anmeldung', (c) => c.text('ok'))

/** A form POST as it reaches the server behind the TLS proxy: the request reads http://, the browser's Origin https://. */
async function status(host: string, headers: Record<string, string>, method = 'POST'): Promise<number> {
  const body = method === 'POST' ? 'x' : undefined
  const request = new Request(`http://${host}/api/anmeldung`, {
    method,
    headers: { host, 'content-type': 'application/x-www-form-urlencoded', ...headers },
    body,
  })

  return (await app.request(request)).status
}

test('a form posted from the site passes, behind the proxy as well', async () => {
  expect(await status('mens-circle.de', { origin: 'https://mens-circle.de' })).toBe(200)
  expect(await status('mens-circle.de', { origin: 'https://mens-circle.de', 'sec-fetch-site': 'same-origin' })).toBe(200)
  // The public origin passes even when the proxy names the container as the host.
  expect(await status('app:8090', { origin: 'https://mens-circle.de' })).toBe(200)
  // Run locally: the origin is the host the request went to.
  expect(await status('localhost:4321', { origin: 'http://localhost:4321' })).toBe(200)
})

test('a write from another site, or one that names no origin, is refused', async () => {
  expect(await status('mens-circle.de', { origin: 'https://evil.example' })).toBe(403)
  expect(await status('mens-circle.de', { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' })).toBe(403)
  expect(await status('mens-circle.de', {})).toBe(403)
  expect(await status('mens-circle.de', { origin: 'null' })).toBe(403)
  // A spoofed forwarded host is no part of the check.
  expect(await status('mens-circle.de', { origin: 'https://evil.example', 'x-forwarded-host': 'evil.example' })).toBe(403)
})

test('reads are never refused', async () => {
  for (const method of ['GET', 'HEAD', 'OPTIONS']) {
    expect(await status('mens-circle.de', { origin: 'https://evil.example' }, method)).toBe(200)
  }
})
