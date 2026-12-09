/** An evening goes public, or back to a draft nobody but the host sees. */
import { eq } from 'drizzle-orm'

import { db } from '@server/db/client'
import { events } from '@server/db/schema'

export const setEventPublished = (id: string, is_published: boolean): void => {
  db().update(events).set({ is_published }).where(eq(events.id, id)).run()
}
