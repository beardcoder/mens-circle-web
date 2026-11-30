import { expect, test } from 'bun:test'

import { eventPanel, nextEventWidget, overviewPage } from '../src/lib/server/registration-admin'
import type { Item, Store } from '../src/lib/server/registration-tasks'

// The admin's views of the registrations: names beside the evening's date, never a bare id.

const event = (id: string, startsAt: string): Item => ({
  id,
  slug: id,
  status: 'published',
  data: { title: 'Männerkreis', starts_at: startsAt, ends_at: startsAt.replace('T18', 'T20'), max_participants: 8 },
  updatedAt: '',
})

const registration = (id: string, eventId: string, first: string, cancelled = false): Item => ({
  id,
  slug: null,
  status: 'published',
  data: {
    event: eventId,
    first_name: first,
    last_name: 'Muster',
    email: `${first.toLowerCase()}@example.invalid`,
    phone: '',
    ...(cancelled ? { cancelled_at: '2099-01-01T10:00:00.000Z' } : {}),
  },
  updatedAt: '',
})

const items: Record<string, Item[]> = {
  events: [event('a', '2099-01-01T18:00:00.000Z'), event('b', '2099-02-01T18:00:00.000Z')],
  registrations: [registration('r1', 'a', 'Bert'), registration('r2', 'a', 'Anton'), registration('r3', 'a', 'Carl', true), registration('r4', 'b', 'Dieter')],
}

const store = {
  content: {
    get: async (collection: string, id: string) => items[collection]?.find((item) => item.id === id) ?? null,
    list: async (collection: string, { where }: { where?: { fieldFilters?: Record<string, unknown> } }) => ({
      items: (items[collection] ?? []).filter((item) => !where?.fieldFilters?.event || item.data.event === where.fieldFilters.event),
      hasMore: false,
    }),
  },
} as unknown as Store

const rows = (blocks: Record<string, unknown>[]) =>
  blocks.filter((block) => block.type === 'table').map((block) => (block.rows as Record<string, string>[]).map((row) => `${row.name} (${row.state})`))

test('the panel under an event lists its registrations, seat holders first', async () => {
  const blocks = await eventPanel(store, 'a')

  expect(rows(blocks)).toEqual([['Anton Muster (Angemeldet)', 'Bert Muster (Angemeldet)', 'Carl Muster (Abgesagt)']])
  expect(JSON.stringify(blocks[0])).toContain('2 / 8')
})

test('the admin page groups registrations under their evening, newest first', async () => {
  const blocks = await overviewPage(store)
  const headers = blocks.filter((block) => block.type === 'header').map((block) => block.text)

  expect(headers).toEqual(['Sonntag, 1. Februar 2099 · 19:00–21:00 Uhr · Männerkreis', 'Donnerstag, 1. Januar 2099 · 19:00–21:00 Uhr · Männerkreis'])
  expect(rows(blocks)[0]).toEqual(['Dieter Muster (Angemeldet)'])
})

test('the widget shows the next evening and who holds a seat', async () => {
  const blocks = await nextEventWidget(store, new Date('2098-12-20T12:00:00Z'))

  expect(blocks[0]).toEqual({ type: 'section', text: 'Donnerstag, 1. Januar 2099 · 19:00–21:00 Uhr · Männerkreis' })
  expect(blocks[1]).toEqual({ type: 'context', text: '2 von 8 Plätzen belegt' })
})
