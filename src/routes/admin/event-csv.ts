/** `/admin/termine/:id/teilnehmer.csv`: the evening's list as a CSV file (semicolons and a BOM, as Excel in German reads it). */
import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'
import { holdsASeat } from '@lib/registration'
import { findEvent, listRegistrations } from '@server/db/queries'

/** Quoted, and never starting with a character a spreadsheet would run as a formula. */
const cell = (value: string): string => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`

export default new Hono<AppEnv>().get('/:id/teilnehmer.csv', (c) => {
  const event = findEvent(c.req.param('id'))

  if (!event) return c.text('Not found', 404)

  const rows = listRegistrations(event.id).map((r) => [r.first_name, r.last_name, r.email, r.phone, holdsASeat(r.status) ? 'angemeldet' : 'abgesagt', r.note])
  const csv = [['Vorname', 'Nachname', 'E-Mail', 'Telefon', 'Status', 'Notiz'], ...rows].map((row) => row.map(cell).join(';')).join('\r\n')

  return c.body(`\uFEFF${csv}\r\n`, 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="teilnehmer-${event.event_date}.csv"`,
  })
})
