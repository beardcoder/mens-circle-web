/**
 * The one form for an evening, new or stored, a client component. Native controls (the
 * phone's own date and time pickers), a single column on phones. A refusal marks its
 * fields and says so under the button, and what was typed stays.
 */
import { button, checkbox, control, cx } from '@lib/ui'

import Field from '@components/shared/Field'
import Form, { FormStatus, Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'

interface Props {
  /** The POST handler it is sent to (`/admin/api/termin/anlegen` or `/admin/api/termin/speichern`). */
  action: string
  /** What the fields show: the stored evening, or a suggestion for a new one. */
  values: Record<string, string>
  submit: string
  /** The stored event's id, for an update. */
  id?: string
}

const group = 'grid gap-5 border-t-2 border-line-bold pt-5 sm:grid-cols-2'
const legend = 'font-display text-xl font-extrabold text-fg sm:col-span-2'

function EventForm({ action, values, submit, id }: Props) {
  const input = (name: string) => ({
    id: `event-${name}`,
    name,
    value: values[name] ?? '',
    class: control('sm'),
    'aria-describedby': `event-${name}-error`,
  })

  return (
    <Form id="event" action={action} name="event" class="grid max-w-form gap-8">
      {id && <input type="hidden" name="id" value={id} />}

      <div class={group}>
        <h2 class={legend}>Wann</h2>
        <Field for="event-event_date" label="Tag" name="event_date" class="sm:col-span-2">
          <input type="date" required {...input('event_date')} />
        </Field>
        <Field for="event-start_time" label="Beginn" name="start_time">
          <input type="time" required {...input('start_time')} />
        </Field>
        <Field for="event-end_time" label="Ende" optional name="end_time">
          <input type="time" {...input('end_time')} />
        </Field>
      </div>

      <div class={group}>
        <h2 class={legend}>Was</h2>
        <Field for="event-title" label="Titel" name="title" class="sm:col-span-2">
          <input type="text" required maxlength={120} {...input('title')} />
        </Field>
        <Field for="event-max_participants" label="Plätze" name="max_participants">
          <input type="number" inputmode="numeric" min="1" max="200" required {...input('max_participants')} />
        </Field>
        <Field for="event-cost_basis" label="Beitrag" optional hint="Leer heißt: auf Spendenbasis." name="cost_basis">
          <input type="text" maxlength={120} {...input('cost_basis')} />
        </Field>
        <Field
          for="event-description"
          label="Beschreibung"
          optional
          hint="Eine Leerzeile trennt Absätze, Zeilen mit „- “ werden eine Liste."
          name="description"
          class="sm:col-span-2"
        >
          <textarea id="event-description" name="description" rows={8} maxlength={5000} class={control('sm', 'multiline')}>
            {values.description ?? ''}
          </textarea>
        </Field>
      </div>

      <div class={group}>
        <h2 class={legend}>Wo</h2>
        <Field for="event-location" label="Ort" optional hint="Der Name des Hauses oder Raums." name="location" class="sm:col-span-2">
          <input type="text" maxlength={120} {...input('location')} />
        </Field>
        <Field for="event-street" label="Straße und Hausnummer" optional name="street" class="sm:col-span-2">
          <input type="text" maxlength={120} autocomplete="off" {...input('street')} />
        </Field>
        <Field for="event-postal_code" label="PLZ" optional name="postal_code">
          <input type="text" inputmode="numeric" maxlength={10} autocomplete="off" {...input('postal_code')} />
        </Field>
        <Field for="event-city" label="Stadt" optional name="city">
          <input type="text" maxlength={80} autocomplete="off" {...input('city')} />
        </Field>
        <Field
          for="event-location_details"
          label="Treffpunkt"
          optional
          hint="Zum Beispiel: Eingang im Hof, zweiter Stock."
          name="location_details"
          class="sm:col-span-2"
        >
          <input type="text" maxlength={300} {...input('location_details')} />
        </Field>
        <Field
          for="event-coordinates"
          label="Koordinaten für die Karte"
          optional
          hint="Breite, Länge – so wie die Karten-App sie kopiert: 48.8817, 12.5731"
          name="coordinates"
          class="sm:col-span-2"
        >
          <input type="text" inputmode="decimal" maxlength={60} autocomplete="off" {...input('coordinates')} />
        </Field>
      </div>

      <div class="grid gap-5 border-t-2 border-line-bold pt-5">
        <label class="flex items-start gap-3 text-md text-fg">
          <input type="checkbox" name="is_published" value="1" checked={!!values.is_published} class={checkbox} />
          <span>
            <span class="font-bold">Öffentlich</span>
            <span class="block text-sm text-fg-muted">Der Termin steht auf der Website und nimmt Anmeldungen an. Ohne Häkchen bleibt er ein Entwurf.</span>
          </span>
        </label>
        <Submit class={cx(button({ size: 'lg' }), 'sm:w-fit')}>{submit}</Submit>
        <FormStatus />
      </div>
    </Form>
  )
}

export default island('EventForm', EventForm)
