/** The back office's sign-in sessions; only the hash of a token is stored (`lib/server/session.ts`). */
import { and, eq, gt, lt } from 'drizzle-orm'

import { db } from '../db'
import { adminSessions, nowIso } from '../schema'

export const sessionStore = {
  /** Stores a new session and drops the expired ones. */
  insert(token_hash: string, expires_at: string): void {
    db().delete(adminSessions).where(lt(adminSessions.expires_at, nowIso())).run()
    db().insert(adminSessions).values({ token_hash, expires_at }).run()
  },

  /** Whether the hash names a session that has not expired. */
  exists(tokenHash: string): boolean {
    return !!db()
      .select({ token_hash: adminSessions.token_hash })
      .from(adminSessions)
      .where(and(eq(adminSessions.token_hash, tokenHash), gt(adminSessions.expires_at, nowIso())))
      .get()
  },

  remove(tokenHash: string): void {
    db().delete(adminSessions).where(eq(adminSessions.token_hash, tokenHash)).run()
  },
}
