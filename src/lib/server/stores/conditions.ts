/** Query pieces more than one store needs. */
import { and, inArray, isNull, type SQL, sql } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'

import { SEAT_STATUSES } from '../../shared/event-row'
import { registrations } from '../schema'

/** A registration that still holds its seat (`holdsASeat()` in `lib/shared/event-row.ts`). */
export const holdsASeat = and(isNull(registrations.deleted), inArray(registrations.status, SEAT_STATUSES))

/** Names sort as people read them, not by code point. */
export const byName = (column: SQLiteColumn): SQL => sql`${column} collate nocase`
