import type { PageContext } from '@lib/page'
import { db } from '@server/db/client'
import { events } from '@server/db/schema'

const databaseAnswers = (): boolean => {
  try {
    db().select({ id: events.id }).from(events).limit(1).get()

    return true
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[health] database unavailable', String(err))

    return false
  }
}

export const GET = (c: PageContext) => {
  c.header('Cache-Control', 'no-store')

  return databaseAnswers() ? c.text('ok') : c.text('database unavailable', 503)
}
