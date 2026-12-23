import { expect, test } from 'bun:test'

import { buildIcs, calendarEventFrom, googleCalendarUrl } from '../src/lib/ics'

const row = {
  id: 'e1',
  title: 'Männerkreis',
  slug: '2026-07-15',
  description: 'Ein Abend im Kreis.\nMit Zeit zum Zuhören; ohne Ratschläge, ohne Druck.',
  event_date: '2026-07-15',
  start_time: '19:00',
  end_time: '21:30',
  location: 'Gemeindehaus St. Jakob',
  location_details: 'Eingang über den Hof, erster Stock',
  street: 'Pfarrplatz 1',
  postal_code: '94315',
  city: 'Straubing',
  cost_basis: 'Spendenbasis (Empfehlung 15–25 €)',
  latitude: 48.8818,
  longitude: 12.5734,
  updated_at: '2026-07-01T10:00:00.000Z',
}

const ev = calendarEventFrom(row, 'https://mens-circle.de')
const now = new Date('2026-07-02T08:00:00Z')

const unfolded = (ics: string) => ics.replace(/\r\n[ \t]/g, '')

test('times are the Berlin wall clock as UTC; a missing or early end means 90 minutes', () => {
  const ics = buildIcs(ev, now)

  expect(ics).toContain('DTSTART:20260715T170000Z')
  expect(ics).toContain('DTEND:20260715T193000Z')
  expect(ics).toContain('DTSTAMP:20260702T080000Z')
  expect(buildIcs({ ...ev, eventDate: '2026-11-12' })).toContain('DTSTART:20261112T180000Z')
  expect(buildIcs({ ...ev, endTime: '' })).toContain('DTEND:20260715T183000Z')
  expect(buildIcs({ ...ev, startTime: '23:00', endTime: '' })).toContain('DTEND:20260715T223000Z')
  expect(buildIcs({ ...ev, endTime: '18:00' })).toContain('DTEND:20260715T183000Z')
  expect(buildIcs({ ...ev, startTime: '' })).toBe('')
})

test('the entry carries the place, the link, the reminders and the notes', () => {
  const ics = unfolded(buildIcs(ev, now))

  expect(ics).toContain('UID:e1@mens-circle.de')
  expect(ics).toContain('SUMMARY:Männerkreis')
  expect(ics).toContain('LOCATION:Gemeindehaus St. Jakob\\, Pfarrplatz 1\\, 94315 Straubing')
  expect(ics).toContain('GEO:48.8818;12.5734')
  expect(ics).toContain('URL:https://mens-circle.de/event/2026-07-15')
  expect(ics).toContain('LAST-MODIFIED:20260701T100000Z')
  expect(ics).toContain('STATUS:CONFIRMED')
  expect(ics).toContain('TRIGGER:-P1D')
  expect(ics).toContain('TRIGGER:-PT1H')
  expect(ics).toContain('DESCRIPTION:Ein Abend im Kreis.\\nMit Zeit zum Zuhören\\; ohne Ratschläge\\, ohne Druck.')
  expect(ics).toContain('So findest du hin: Eingang über den Hof\\, erster Stock')
  expect(ics).toContain('Beitrag: Spendenbasis (Empfehlung 15–25 €)')
  expect(ics).toContain('Alle Infos zum Abend: https://mens-circle.de/event/2026-07-15')
})

test('without coordinates there is no map pin', () => {
  expect(buildIcs({ ...ev, latitude: null, longitude: null }, now)).not.toContain('GEO:')
})

test('lines fold at 75 octets without splitting a character, and end in CRLF', () => {
  const ics = buildIcs({ ...ev, description: 'Grüße aus dem Kreis. '.repeat(20) }, now)

  for (const line of ics.split('\r\n')) {
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    expect(line).not.toContain('\uFFFD')
  }

  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  expect(unfolded(ics)).toContain(`DESCRIPTION:${'Grüße aus dem Kreis. '.repeat(20).trim()}`)
})

test('the Google link carries the same time, place and notes', () => {
  const url = new URL(googleCalendarUrl(ev))

  expect(url.searchParams.get('dates')).toBe('20260715T190000/20260715T213000')
  expect(url.searchParams.get('ctz')).toBe('Europe/Berlin')
  expect(url.searchParams.get('location')).toBe('Gemeindehaus St. Jakob, Pfarrplatz 1, 94315 Straubing')
  expect(url.searchParams.get('details')).toContain('So findest du hin')
})
