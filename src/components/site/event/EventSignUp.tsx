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
import Form, { fieldControl, FormStatus, Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'
import SeatBar, { freeSeatLabel } from '@components/shared/SeatBar'
import Honeypot from '@components/site/forms/Honeypot'
import PrivacyConsent from '@components/site/forms/PrivacyConsent'

interface Props {
  event: string
  /** The circle's places and how many are free now. */
  seats: { total: number; free: number }
  contribution: { main: string; note: string }
}

const ID = 'register'

function EventSignUp({ event, seats, contribution }: Props) {
  const [joined, setJoined] = useState(false)

  return (
    <>
      <h2 id="anmeldung-title" class="text-sub text-fg">
        Anmeldung zum Männerkreis
      </h2>
      <SeatBar class="mt-5" seats={seats} taking={joined} text={freeSeatLabel(joined ? seats.free - 1 : seats.free)} />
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
        track="event-registration"
        context={{ event_id: event }}
        onSuccess={() => setJoined(true)}
        class="grid gap-6"
      >
        <Honeypot />
        <input type="hidden" name="event_id" value={event} />
        <div hidden={joined} class="@container grid gap-6 transition-[opacity,display] transition-discrete duration-150 ease-out [[hidden]]:opacity-0">
          <div class="grid gap-6 @sm:grid-cols-2 @sm:gap-4">
            <Field label="Vorname" name="first_name">
              <input {...fieldControl(ID, 'first_name')} autocomplete="given-name" required class={control()} />
            </Field>
            <Field label="Nachname" name="last_name">
              <input {...fieldControl(ID, 'last_name')} autocomplete="family-name" required class={control()} />
            </Field>
          </div>
          <Field label="E-Mail" name="email">
            <input {...fieldControl(ID, 'email')} type="email" autocomplete="email" inputmode="email" required class={control()} />
          </Field>
          <Field label="Handynummer" name="phone_number" optional hint="Wenn sich am selben Tag etwas ändert, kann ich dich so erreichen.">
            <input
              {...fieldControl(ID, 'phone_number')}
              type="tel"
              autocomplete="tel"
              inputmode="tel"
              aria-describedby={`${ID}-phone_number-hint`}
              class={control()}
            />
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
