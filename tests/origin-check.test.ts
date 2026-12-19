/** Regression guard for the 403 that once broke every Anmeldung in production: "Cross-site POST form submissions are forbidden". */
import { expect, test } from 'bun:test'

import { crossSiteWrite } from '../src/http/security'

const site = new URL('https://mens-circle.de')

/** A form POST as it reaches the server behind the TLS proxy: the request reads http://, the browser's Origin https://. */
const post = (host: string, headers: Record<string, string>) =>
  new Request(`http://${host}/event/testabend?_action=registration.register`, { method: 'POST', headers: { host, ...headers }, body: 'x' })

test('a form posted from the site passes, behind the proxy as well', () => {
  expect(crossSiteWrite(post('mens-circle.de', { origin: 'https://mens-circle.de' }), site)).toBe(false)
  expect(crossSiteWrite(post('mens-circle.de', { origin: 'https://mens-circle.de', 'sec-fetch-site': 'same-origin' }), site)).toBe(false)
  // The public origin passes even when the proxy names the container as the host.
  expect(crossSiteWrite(post('app:8090', { origin: 'https://mens-circle.de' }), site)).toBe(false)
  // Run locally: the origin is the host the request went to.
  expect(crossSiteWrite(post('localhost:4321', { origin: 'http://localhost:4321' }), site)).toBe(false)
})

test('a write from another site, or one that names no origin, is refused', () => {
  expect(crossSiteWrite(post('mens-circle.de', { origin: 'https://evil.example' }), site)).toBe(true)
  expect(crossSiteWrite(post('mens-circle.de', { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' }), site)).toBe(true)
  expect(crossSiteWrite(post('mens-circle.de', {}), site)).toBe(true)
  expect(crossSiteWrite(post('mens-circle.de', { origin: 'null' }), site)).toBe(true)
  // A spoofed forwarded host is no part of the check.
  expect(crossSiteWrite(post('mens-circle.de', { origin: 'https://evil.example', 'x-forwarded-host': 'evil.example' }), site)).toBe(true)
})

test('reads are never refused', () => {
  for (const method of ['GET', 'HEAD', 'OPTIONS']) {
    expect(crossSiteWrite(new Request('http://mens-circle.de/', { method, headers: { origin: 'https://evil.example' } }), site)).toBe(false)
  }
})
