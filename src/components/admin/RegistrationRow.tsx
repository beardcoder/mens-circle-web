import type { RegistrationRecord } from '@lib/registration'
import { phoneLinks } from '@lib/format'
import { formatInstant } from '@lib/time'
import { button, cx, link } from '@lib/ui'

import Action from '@components/admin/Action'
import NoteForm from '@components/admin/NoteForm'

/**
 * One person on an evening's list: the name as the row, and behind it (a native
 * `<details>`) how to reach him, the host's note and what can be done: small client
 * components (NoteForm, Action) sent to their POST handlers (`/admin/api/anmeldung/*`);
 * a refusal shows in the page's note.
 */
interface Props {
  registration: RegistrationRecord
  /** Whether he holds a seat (else: cancelled). */
  seated: boolean
}

const chip = 'inline-flex min-h-11 items-center border-2 border-line-bold px-3 text-base font-bold text-fg hover:bg-fg hover:text-surface'

/** When he signed up, cancelled, and which mails he got. */
const history = (r: RegistrationRecord, seated: boolean): string =>
  [
    r.registered_at && `Angemeldet ${formatInstant(r.registered_at)}`,
    r.cancelled_at && !seated && `abgesagt ${formatInstant(r.cancelled_at)}`,
    seated && (r.confirmation_sent_at ? 'Bestätigung gesendet' : 'keine Bestätigung gesendet'),
    r.reminder_sent_at && 'Erinnerung gesendet',
  ]
    .filter(Boolean)
    .join(' · ')

export default function RegistrationRow({ registration: r, seated }: Props) {
  const phone = phoneLinks(r.phone)
  const state = seated ? '' : 'Abgesagt'

  return (
    <li class="border-b border-line-strong">
      <details class="group/person">
        <summary class="flex min-h-14 list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
          <span class="min-w-0">
            <span class={cx('block text-md font-bold wrap-anywhere', seated ? 'text-fg' : 'text-fg-muted line-through')}>
              {r.first_name} {r.last_name}
            </span>
            {(state || r.note) && <span class="block text-sm text-fg-muted">{[state, r.note].filter(Boolean).join(' · ')}</span>}
          </span>
          <span
            aria-hidden="true"
            class="shrink-0 font-display text-[1.75rem] leading-none font-extrabold text-accent transition-transform duration-180 group-open/person:rotate-45"
          >
            +
          </span>
        </summary>

        <div class="grid gap-5 pb-6">
          <div class="flex flex-wrap gap-2">
            {phone && (
              <>
                <a href={phone.tel} class={chip}>
                  Anrufen
                </a>
                <a href={phone.whatsapp} rel="noopener noreferrer" target="_blank" class={chip}>
                  WhatsApp
                </a>
              </>
            )}
            <a href={`mailto:${r.email}`} class={chip}>
              E-Mail
            </a>
          </div>

          <dl class="grid gap-1 text-base text-fg-soft">
            <div class="wrap-anywhere">
              <dt class="sr-only">E-Mail</dt>
              <dd>{r.email}</dd>
            </div>
            {r.phone && (
              <div>
                <dt class="sr-only">Telefon</dt>
                <dd>{r.phone}</dd>
              </div>
            )}
            <div>
              <dt class="sr-only">Verlauf</dt>
              <dd class="text-sm text-fg-muted">{history(r, seated)}</dd>
            </div>
          </dl>

          <NoteForm record={r.id} note={r.note} />

          <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Action
              action={seated ? '/admin/api/anmeldung/absagen' : '/admin/api/anmeldung/wiederherstellen'}
              name={seated ? 'registration-cancel' : 'registration-restore'}
              record={r.id}
              label={seated ? 'Absagen' : 'Platz geben'}
              look={button({ variant: 'secondary', size: 'sm' })}
            />
            {seated && (
              <Action
                action="/admin/api/anmeldung/bestaetigung"
                name="registration-resend"
                record={r.id}
                label="Bestätigung senden"
                look={cx(link, 'min-h-11 text-base font-bold')}
              />
            )}
            <a href={`/admin/teilnehmer/${r.participant_id}`} class={cx(link, 'inline-flex min-h-11 items-center text-base font-bold')}>
              Person
            </a>
          </div>

          <details>
            <summary class="min-h-11 text-base font-bold text-danger">Anmeldung löschen …</summary>
            <div class="mt-2 grid gap-3">
              <p class="text-base text-fg-soft">Die Anmeldung verschwindet ganz, ohne Nachricht an ihn. Zum Freigeben des Platzes reicht „Absagen“.</p>
              <Action
                action="/admin/api/anmeldung/loeschen"
                name="registration-remove"
                record={r.id}
                label="Endgültig löschen"
                look={cx(button({ variant: 'secondary', size: 'sm' }), 'w-fit')}
              />
            </div>
          </details>
        </div>
      </details>
    </li>
  )
}
