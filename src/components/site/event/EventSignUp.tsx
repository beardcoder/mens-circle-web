/**
 * The open evening's registration, a client component: the seat bar, the contribution
 * and the form, sent by fetch to its POST handler (`/api/anmeldung`). It answers in
 * place: on success the fields give way to the message and the seat bar takes the
 * chair; a refusal marks the fields and keeps what was typed. Seats are the rendered
 * snapshot; the handler checks capacity again, and the next page load shows its count.
 */
import { useState } from 'hono/jsx'
import { button, control } from '@lib/ui'

import Field from '@components/shared/Field'
import Form, { FormStatus, Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'
import SeatBar, { freeSeatLabel } from '@components/shared/SeatBar'
import Honeypot from '@components/site/forms/Honeypot'
import PrivacyConsent from '@components/site/forms/PrivacyConsent'

interface Props {
  event: string
  seats: { total: number; free: number } | null
  /** Seats free now. */
  free: number
  contribution: { main: string; note: string }
}

const ID = 'register'

/** A control's id, name and error line. */
const field = (name: string) => ({ id: `${ID}-${name}`, name, 'aria-describedby': `${ID}-${name}-error` })

function EventSignUp({ event, seats, free, contribution }: Props) {
  const [joined, setJoined] = useState(false)

  return (
    <>
      <h2 id="anmeldung-title" class="text-sub text-fg">
        Anmeldung zum Männerkreis
      </h2>
      <SeatBar class="mt-5" seats={seats} taking={joined} text={freeSeatLabel(joined ? free - 1 : free)} />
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
      <Form
        id={ID}
        action="/api/anmeldung"
        name="register"
        autocomplete="on"
        track="event-registration"
        context={{ event_id: event }}
        onSuccess={() => setJoined(true)}
        class="grid gap-6"
      >
        <Honeypot />
        <input type="hidden" name="event_id" value={event} />
        <div hidden={joined} class="@container grid gap-6 transition-[opacity,display] transition-discrete duration-150 ease-out [[hidden]]:opacity-0">
          <div class="grid gap-6 @sm:grid-cols-2 @sm:gap-4">
            <Field for={`${ID}-first_name`} label="Vorname" name="first_name">
              <input {...field('first_name')} autocomplete="given-name" required class={control()} />
            </Field>
            <Field for={`${ID}-last_name`} label="Nachname" name="last_name">
              <input {...field('last_name')} autocomplete="family-name" required class={control()} />
            </Field>
          </div>
          <Field for={`${ID}-email`} label="E-Mail" name="email">
            <input {...field('email')} type="email" autocomplete="email" inputmode="email" required class={control()} />
          </Field>
          <Field
            for={`${ID}-phone_number`}
            label="Handynummer"
            optional
            hint="Wenn sich am selben Tag etwas ändert, kann ich dich so erreichen."
            hintId={`${ID}-phone_number-hint`}
          >
            <input {...field('phone_number')} type="tel" autocomplete="tel" inputmode="tel" aria-describedby={`${ID}-phone_number-hint`} class={control()} />
          </Field>
          <PrivacyConsent>gelesen und stimme der Verarbeitung meiner Daten zu.</PrivacyConsent>
          <div class="mt-2 grid gap-3">
            <Submit class={button({ size: 'lg', block: true })}>Anmelden</Submit>
            <p class="text-sm text-fg-muted">Du bekommst eine Bestätigung per E-Mail. Über den Link in der Mail kannst du bei Bedarf absagen.</p>
          </div>
        </div>
        <FormStatus />
      </Form>
    </>
  )
}

export default island('EventSignUp', EventSignUp)
