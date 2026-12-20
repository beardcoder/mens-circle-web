/** `/admin/termine/:id/teilnehmer.csv`: the evening's list as a CSV file (semicolons and a BOM, as Excel in German reads it). */
import { holdsASeat } from '@lib/registration'
import { findEvent, listRegistrations } from '@server/db/queries'

import type { Route } from '../../http/route'

/** Quoted, and never starting with a character a spreadsheet would run as a formula. */
const cell = (value: string): string => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`

export default {
  GET(ctx) {
    const event = findEvent(ctx.params.id ?? '')

    if (!event) return new Response('Not found', { status: 404 })

    const rows = listRegistrations(event.id).map((r) => [r.first_name, r.last_name, r.email, r.phone, holdsASeat(r.status) ? 'angemeldet' : 'abgesagt', r.note])
    const csv = [['Vorname', 'Nachname', 'E-Mail', 'Telefon', 'Status', 'Notiz'], ...rows].map((row) => row.map(cell).join(';')).join('\r\n')

    return new Response(`\uFEFF${csv}\r\n`, {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="teilnehmer-${event.event_date}.csv"`,
      },
    })
  },
} satisfies Route
