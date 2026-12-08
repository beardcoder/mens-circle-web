/**
 * What the back office's pages share: the note above a page after a write (`?ok=`)
 * or a refused action, and reading a refused form back into its fields. The form
 * rules themselves are in `lib/server/forms/`, one module per type.
 */
export type Errors = Record<string, string>
export type Values = Record<string, string>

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

/** The note above a page: a failed action (set by the middleware) or the code a redirect asked for. */
export const noteOf = ({ url, locals }: { url: URL; locals: App.Locals }): { note?: string; noteTone: 'success' | 'error' } => {
  if (locals.actionError) return { note: locals.actionError, noteTone: 'error' }

  const code = url.searchParams.get('ok') ?? ''
  const sent = /^sent-(\d+)$/.exec(code)

  if (sent)
    return {
      note: sent[1] === '1' ? 'Die Nachricht ist an eine Person rausgegangen.' : `Die Nachricht ist an ${sent[1]} Personen rausgegangen.`,
      noteTone: 'success',
    }

  return { note: NOTES[code], noteTone: 'success' }
}

/** A refused form as typed, to fill it in again. */
export const typedValues = (form: FormData): Values =>
  Object.fromEntries([...form.entries()].flatMap(([name, value]) => (typeof value === 'string' ? [[name, value]] : [])))

/** The first message per field of a refused action's input (`error.fields`). */
export const firstErrors = (fields: Record<string, string[] | undefined>): Errors =>
  Object.fromEntries(Object.entries(fields).flatMap(([name, messages]) => (messages?.[0] ? [[name, messages[0]]] : [])))
