/** Small state between runs, by key (`retention_day`). */
import { eq } from 'drizzle-orm'

import { db } from '../db'
import { meta } from '../schema'

export const metaStore = {
  get(key: string): string | null {
    return db().select({ value: meta.value }).from(meta).where(eq(meta.key, key)).get()?.value ?? null
  },

  set(key: string, value: string): void {
    db().insert(meta).values({ key, value }).onConflictDoUpdate({ target: meta.key, set: { value } }).run()
  },
}
