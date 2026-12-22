/** The site's mails leave through listmonk's transactional API, to the address alone, never as a subscriber. */
import { afterAll, beforeAll, expect, test } from 'bun:test'

import site from '../src/data/site.json'
import { config } from '../src/server/config'
import { deliver, useMailTransport } from '../src/server/mailer'

const calls: Array<{ path: string; auth: string | null; body: Record<string, unknown> }> = []
let status = 200

const listmonk = Bun.serve({
  port: 0,
  async fetch(request) {
    calls.push({ path: new URL(request.url).pathname, auth: request.headers.get('authorization'), body: await request.json() })

    return Response.json({ data: true }, { status })
  },
})

const saved = { ...config }

beforeAll(() => {
  useMailTransport(null)
  Object.assign(config, {
    LISTMONK_URL: `http://127.0.0.1:${listmonk.port}`,
    LISTMONK_API_USER: 'site',
    LISTMONK_API_TOKEN: 'secret',
    LISTMONK_TX_TEMPLATE_ID: 7,
  })
})

afterAll(async () => {
  Object.assign(config, saved)
  await listmonk.stop(true)
})

const message = { to: 'anton@example.invalid', subject: 'Anmeldebestätigung', text: 'Hallo Anton', html: '<p>Hallo Anton</p>' }

test('a mail is handed to /api/tx in external mode with its rendered HTML', async () => {
  expect(await deliver(message)).toBe(true)
  expect(calls.at(-1)).toEqual({
    path: '/api/tx',
    auth: 'token site:secret',
    body: {
      subscriber_mode: 'external',
      subscriber_emails: ['anton@example.invalid'],
      template_id: 7,
      subject: 'Anmeldebestätigung',
      data: { html: '<p>Hallo Anton</p>' },
      altbody: 'Hallo Anton',
      content_type: 'html',
      headers: [{ 'Reply-To': site.contactEmail }],
    },
  })
})

test('a refusal from listmonk is a mail not sent, never a thrown error', async () => {
  status = 400
  expect(await deliver(message)).toBe(false)
  status = 200
})

test('without the template id nothing is sent', async () => {
  config.LISTMONK_TX_TEMPLATE_ID = 0
  const before = calls.length

  expect(await deliver(message)).toBe(false)
  expect(calls.length).toBe(before)
  config.LISTMONK_TX_TEMPLATE_ID = 7
})
