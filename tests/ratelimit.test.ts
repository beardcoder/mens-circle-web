import { expect, test } from 'bun:test'
import { Hono } from 'hono'
import { rateLimiter } from 'hono-rate-limiter'

import { clientIp, parseTrustedProxy, type TrustedProxy } from '../src/server/ratelimit'

/** Bun's server as Hono sees it (`env`): it names the socket's peer address. */
const server = (peer?: string) => ({ requestIP: () => (peer ? { address: peer, family: 'IPv4', port: 40000 } : null) })

/** The address clientIp keys a request by, read inside a Hono app as the writes read it. */
async function ipOf(headers: Record<string, string>, peer: string | undefined, trust: TrustedProxy): Promise<string> {
  const app = new Hono().get('/', (c) => c.text(clientIp(c, trust)))

  return (await app.request('/', { headers }, server(peer))).text()
}

test('a forged X-Forwarded-For never changes the bucket', async () => {
  for (const trust of ['none', 'cloudflare'] as const) {
    const honest = await ipOf({ 'cf-connecting-ip': '203.0.113.7' }, '10.0.0.2', trust)

    for (const xff of ['198.51.100.1', '198.51.100.2, 203.0.113.7', 'unknown']) {
      expect(await ipOf({ 'x-forwarded-for': xff, 'cf-connecting-ip': '203.0.113.7' }, '10.0.0.2', trust)).toBe(honest)
    }
  }
})

test('the limit holds while the client rotates X-Forwarded-For', async () => {
  const app = new Hono().use(rateLimiter({ windowMs: 3_600_000, limit: 3, keyGenerator: (c) => clientIp(c, 'none') })).post('/', (c) => c.text('ok'))
  const statuses: number[] = []

  for (let i = 0; i < 5; i++) {
    statuses.push((await app.request('/', { method: 'POST', headers: { 'x-forwarded-for': `198.51.100.${i}` } }, server('192.0.2.10'))).status)
  }

  expect(statuses).toEqual([200, 200, 200, 429, 429])
})

test('cloudflare mode keys by CF-Connecting-IP, otherwise by the peer address', async () => {
  const headers = { 'cf-connecting-ip': ' 203.0.113.7 ' }

  expect(await ipOf(headers, '10.0.0.2', 'cloudflare')).toBe('203.0.113.7')
  expect(await ipOf(headers, '10.0.0.2', 'none')).toBe('10.0.0.2')
  expect(await ipOf({}, '10.0.0.2', 'cloudflare')).toBe('10.0.0.2')
  expect(await ipOf({}, undefined, 'none')).toBe('unknown')
})

test('only the literal "cloudflare" trusts a header', () => {
  expect(parseTrustedProxy('cloudflare')).toBe('cloudflare')

  for (const value of ['', 'none', 'Cloudflare', 'true', 'x-forwarded-for']) expect(parseTrustedProxy(value)).toBe('none')
})
