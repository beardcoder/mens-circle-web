import { expect, test } from 'bun:test'

import { cacheControlForRoute } from '../src/app'

test('nothing that carries live or signed-in state may be stored', () => {
  for (const pathname of ['/admin', '/admin/termine', '/admin/termine/abc/teilnehmer.csv', '/anmeldung/absagen']) {
    expect(cacheControlForRoute(pathname)).toBe('private, no-store')
  }
})

test('a path that merely starts with the same letters is not private', () => {
  expect(cacheControlForRoute('/administration')).toBe('public, max-age=0, must-revalidate')
  expect(cacheControlForRoute('/anmeldungen')).toBe('public, max-age=0, must-revalidate')
})

test('public HTML is stored but revalidated, never served stale', () => {
  for (const pathname of ['/', '/event', '/event/2026-09-18', '/impressum', '/warum-ich-den-maennerkreis-leite']) {
    expect(cacheControlForRoute(pathname)).toBe('public, max-age=0, must-revalidate')
  }
})
