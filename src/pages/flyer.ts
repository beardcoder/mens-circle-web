import type { PageContext } from '@lib/page'
import { readSchedule } from '@server/db/queries'

export const GET = (c: PageContext) => {
  const schedule = readSchedule(1)
  const next = schedule?.[0]

  if (next) return c.redirect(`/event/${next.slug}/flyer`)

  return schedule
    ? c.text('Der nächste Termin steht noch aus.', 404, { 'Cache-Control': 'no-store' })
    : c.text('Die Termine konnten gerade nicht geladen werden.', 503, { 'Cache-Control': 'no-store' })
}
