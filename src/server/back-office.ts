/**
 * What the back office's pages share: where it starts and the note above a page after
 * a write (`?ok=`, shown by `AdminLayout`). A refused write is shown at its form
 * (lib/form.ts). Who may reach it is checked by the server's door (`http/app.ts`,
 * `signedIn`) and by `host()` in `actions/guards.ts`; the form rules themselves sit in
 * each write (`src/actions/<type>.ts`).
 */
import type { RequestContext } from '../http/route'

/** The line above a back-office page. */
export interface Note {
  text: string
  tone: 'success' | 'error'
}

const BACK_OFFICE = /^\/admin(?:\/|$)/

export const LOGIN_PATH = '/admin/login'

export const inBackOffice = (pathname: string): boolean => BACK_OFFICE.test(pathname)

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
export const backOfficeNote = ({ url }: Pick<RequestContext, 'url'>): Note | undefined => noteFor(url.searchParams.get('ok') ?? '')
