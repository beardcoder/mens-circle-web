/**
 * The note above a back-office page after a write (`?ok=`, shown by `AdminLayout`). A
 * refused write is shown at its form (components/shared/Form.tsx). Who may reach the back office is
 * checked by its basic auth (routes/admin/index.tsx); the form rules sit in each write
 * (`src/actions/<type>.ts`).
 */
import type { Context } from 'hono'

/** The line above a back-office page. */
export interface Note {
  text: string
  tone: 'success' | 'error'
}

/** The note a page shows after a redirect (`?ok=<code>`). */
const NOTES: Record<string, string> = {
  created: 'Der Termin ist angelegt.',
  saved: 'Gespeichert.',
  published: 'Der Termin ist jetzt öffentlich.',
  'published-voice': 'Die Stimme steht jetzt auf der Website.',
  unpublished: 'Der Termin ist wieder ein Entwurf und öffentlich nicht mehr zu sehen.',
  deleted: 'Gelöscht.',
  seated: 'Der Platz ist vergeben.',
  cancelled: 'Abgesagt. Der Platz ist wieder frei.',
  restored: 'Wieder angemeldet.',
  resent: 'Die Bestätigung ist noch einmal rausgegangen.',
}

/** The note a redirect asked for (`?ok=<code>`, `sent-<n>` for a message), if any. */
export const noteFor = (code: string): Note | undefined => {
  const sent = /^sent-(\d+)$/.exec(code)

  if (sent) {
    return {
      text: sent[1] === '1' ? 'Die Nachricht ist an eine Person rausgegangen.' : `Die Nachricht ist an ${sent[1]} Personen rausgegangen.`,
      tone: 'success',
    }
  }

  return NOTES[code] ? { text: NOTES[code], tone: 'success' } : undefined
}

/** The note above the page, as the write before asked for it (`?ok=`). */
export const backOfficeNote = (c: Context): Note | undefined => noteFor(c.req.query('ok') ?? '')
