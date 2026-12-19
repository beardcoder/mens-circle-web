import type { PublicEvent } from '@features/events/event'
import { freeSeatLabel } from '@features/events/seats'
import { formAction } from '@lib/form-action'
import { cx } from '@lib/jsx'
import { button, control } from '@lib/ui'

import Field from '@components/shared/Field'
import SeatBar from '@components/shared/SeatBar'
import FormStatus from '@components/site/forms/FormStatus'
import Honeypot from '@components/site/forms/Honeypot'
import PrivacyConsent from '@components/site/forms/PrivacyConsent'

/**
 * The registration: a server-rendered form that posts to the `registration.register`
 * action. Without JavaScript the page answers the POST itself (`result`, `values`);
 * with it, lib/form.ts sends the same form and answers in place
 * (`EventRegister.client.ts`). Seats are the rendered snapshot; the action checks
 * capacity again. A full evening takes no sign-ups.
 */
interface Props {
  event: PublicEvent
  contribution: { main: string; note: string }
  /** The action's answer when the form was posted without JavaScript. */
  result?: { message: string } | { error: string; fields: Record<string, string> } | null
  /** What was typed, kept after an error. */
  values?: Record<string, string>
}

// Open, a ground and not a box: below lg a dark band from edge to edge; beside the intro it runs
// from under the bar to the opening's foot and out to the window's right edge (EventIntro lets it
// out of the grid; the section is the container that 100cqw measures).
const PANEL =
  'surface-dark min-w-0 lg:scroll-mt-14 scheme-dark p-panel max-lg:-mx-gutter max-lg:px-gutter lg:pt-[calc(var(--spacing-panel)+4rem)] lg:-mr-[max(var(--spacing-gutter),calc((100cqw-80rem)/2))] lg:pr-[max(var(--spacing-gutter),calc((100cqw-80rem)/2))]'

export default function EventRegister({ event, contribution, result = null, values = {} }: Props) {
  const full = event.view.state === 'full'
  const id = 'register'
  const errors = result && 'fields' in result ? result.fields : {}
  const failed = result && 'error' in result ? (Object.values(errors).some(Boolean) ? 'Bitte prüfe die markierten Angaben.' : result.error) : ''

  const field = (name: string) => ({
    id: `${id}-${name}`,
    name,
    value: values[name] ?? '',
    'aria-invalid': errors[name] ? ('true' as const) : undefined,
    'aria-describedby': `${id}-${name}-error`,
  })

  // The open evening's form; a function, so a past or full evening never renders it.
  const openForm = () => (
    <>
      <h2 id="anmeldung-title" class="text-sub text-fg">
        Anmeldung zum Männerkreis
      </h2>
      <SeatBar class="mt-5" seats={event.view.seats} live text={freeSeatLabel(event.availableSpots)} />
      <p class="mt-6 mb-6 max-w-measure text-md text-fg-soft">Deine Anmeldung gilt nur für diesen Abend.</p>
      <dl class="mb-8 text-sm">
        <div class="flex items-baseline justify-between gap-4">
          <dt class="text-fg-muted">Beitrag</dt>
          <dd class="text-right text-fg">
            {contribution.main}
            {contribution.note && <span class="mt-1 block text-xs text-fg-muted">{contribution.note}</span>}
          </dd>
        </div>
      </dl>
      <form
        id={id}
        method="post"
        action={formAction('registration.register')}
        autocomplete="on"
        data-form="register"
        data-on-success="replace"
        data-track="event-registration"
        data-track-context={JSON.stringify({ event_id: event.id })}
        class="grid gap-6"
      >
        <Honeypot />
        <input type="hidden" name="event_id" value={event.id} />
        <div data-hide-on-success class="@container grid gap-6 transition-[opacity,display] transition-discrete duration-150 ease-out [[hidden]]:opacity-0">
          <div class="grid gap-6 @sm:grid-cols-2 @sm:gap-4">
            <Field for={`${id}-first_name`} label="Vorname" errorId={`${id}-first_name-error`} error={errors.first_name}>
              <input {...field('first_name')} autocomplete="given-name" required class={control()} />
            </Field>
            <Field for={`${id}-last_name`} label="Nachname" errorId={`${id}-last_name-error`} error={errors.last_name}>
              <input {...field('last_name')} autocomplete="family-name" required class={control()} />
            </Field>
          </div>
          <Field for={`${id}-email`} label="E-Mail" errorId={`${id}-email-error`} error={errors.email}>
            <input {...field('email')} type="email" autocomplete="email" inputmode="email" required class={control()} />
          </Field>
          <Field
            for={`${id}-phone_number`}
            label="Handynummer"
            optional
            hint="Wenn sich am selben Tag etwas ändert, kann ich dich so erreichen."
            hintId={`${id}-phone_number-hint`}
          >
            <input {...field('phone_number')} type="tel" autocomplete="tel" inputmode="tel" aria-describedby={`${id}-phone_number-hint`} class={control()} />
          </Field>
          <PrivacyConsent errorId={`${id}-privacy-error`} error={errors.privacy} checked={values.privacy === 'on'}>
            gelesen und stimme der Verarbeitung meiner Daten zu.
          </PrivacyConsent>
          <div class="mt-2 grid gap-3">
            <button type="submit" class={button({ size: 'lg', block: true })}>
              <span data-label>Anmelden</span>
            </button>
            <p class="text-sm text-fg-muted">Du bekommst eine Bestätigung per E-Mail. Über den Link in der Mail kannst du bei Bedarf absagen.</p>
          </div>
        </div>
        <FormStatus form={id} error={failed} />
      </form>
    </>
  )

  return (
    <div id="anmeldung" class={PANEL}>
      {result && 'message' in result ? (
        <div role="status">
          <h2 id="anmeldung-title" class="text-sub text-fg">
            Anmeldung bestätigt
          </h2>
          <p class="mt-4 text-md text-fg-soft">{result.message}</p>
        </div>
      ) : event.isPast ? (
        <>
          <h2 id="anmeldung-title" class="text-sub text-fg">
            Dieser Termin ist vorbei
          </h2>
          <a class={cx(button(), 'mt-6')} href="/event#benachrichtigung">
            Termine per E-Mail erhalten
          </a>
        </>
      ) : full ? (
        <>
          <h2 id="anmeldung-title" class="text-sub text-fg">
            Anmeldung zum Männerkreis
          </h2>
          <SeatBar class="mt-5" seats={event.view.seats} text={freeSeatLabel(0)} />
          <a class={cx(button(), 'mt-6')} href="/event">
            Andere Termine ansehen
          </a>
        </>
      ) : (
        openForm()
      )}
    </div>
  )
}
