/**
 * What the back office's pages share: where it starts, the note above a page after a
 * write (`?ok=`) or a refused action (`backOfficeNote`, shown by `AdminLayout`), and a
 * refused form read back into its fields (`formState`). Who may reach it is checked by
 * the server's door (`http/app.ts`, `signedIn`) and by `host()` in `actions/guards.ts`;
 * the form rules themselves sit in each action (`src/actions/<type>.ts`).
 */
import type { ActionName } from '../actions'
import type { Posted, RequestContext } from '../http/route'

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

/** What a failed action says above the page when its fields carry the details. */
export const CHECK_FIELDS = 'Bitte prüfe die markierten Angaben.'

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

/** The note above the page: a refused action's message, else the one its `?ok=` names. */
export const backOfficeNote = ({ form, url }: Pick<RequestContext, 'form' | 'url'>): Note | undefined => {
  if (form && !form.ok) return { text: Object.keys(form.fields).length ? CHECK_FIELDS : form.error, tone: 'error' }

  return noteFor(url.searchParams.get('ok') ?? '')
}

/**
 * A back-office form after its action: on a refusal of this action (the only way a
 * POST renders a page; a write that went through redirects) the values as typed and the
 * first message per field, else `stored` and no errors.
 */
export const formState = (
  form: Posted | undefined,
  action: ActionName,
  stored: () => Record<string, string>,
): { values: Record<string, string>; errors: Record<string, string> } =>
  form && !form.ok && form.action === action ? { values: form.values, errors: form.fields } : { values: stored(), errors: {} }
