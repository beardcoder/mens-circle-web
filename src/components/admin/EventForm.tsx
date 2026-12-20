import { button, checkbox, control, cx } from '@lib/ui'

import Field from '@components/shared/Field'
import FormStatus from '@components/site/forms/FormStatus'

/**
 * The one form for an evening, new or stored. Native controls (the phone's own date
 * and time pickers), a single column on phones. Sent by fetch (lib/form.ts): a
 * refusal marks its fields (`event-<name>-error`) and says so under the button
 * (`event-status`), and what was typed stays.
 */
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

export default function EventForm({ action, values, submit, id }: Props) {
  const input = (name: string) => ({
    id: `event-${name}`,
    name,
    value: values[name] ?? '',
    class: control('sm'),
    'aria-describedby': `event-${name}-error`,
  })

  return (
    <form id="event" method="post" action={action} data-form="event" class="grid max-w-form gap-8">
      {id && <input type="hidden" name="id" value={id} />}

      <div class={group}>
        <h2 class={legend}>Wann</h2>
        <Field for="event-event_date" label="Tag" errorId="event-event_date-error" class="sm:col-span-2">
          <input type="date" required {...input('event_date')} />
        </Field>
        <Field for="event-start_time" label="Beginn" errorId="event-start_time-error">
          <input type="time" required {...input('start_time')} />
        </Field>
        <Field for="event-end_time" label="Ende" optional errorId="event-end_time-error">
          <input type="time" {...input('end_time')} />
        </Field>
      </div>

      <div class={group}>
        <h2 class={legend}>Was</h2>
        <Field for="event-title" label="Titel" errorId="event-title-error" class="sm:col-span-2">
          <input type="text" required maxlength="120" {...input('title')} />
        </Field>
        <Field for="event-max_participants" label="Plätze" errorId="event-max_participants-error">
          <input type="number" inputmode="numeric" min="1" max="200" required {...input('max_participants')} />
        </Field>
        <Field for="event-cost_basis" label="Beitrag" optional hint="Leer heißt: auf Spendenbasis." errorId="event-cost_basis-error">
          <input type="text" maxlength="120" {...input('cost_basis')} />
        </Field>
        <Field
          for="event-description"
          label="Beschreibung"
          optional
          hint="Eine Leerzeile trennt Absätze, Zeilen mit „- “ werden eine Liste."
          errorId="event-description-error"
          class="sm:col-span-2"
        >
          <textarea id="event-description" name="description" rows="8" maxlength="5000" class={control('sm', 'multiline')}>
            {values.description ?? ''}
          </textarea>
        </Field>
      </div>

      <div class={group}>
        <h2 class={legend}>Wo</h2>
        <Field for="event-location" label="Ort" optional hint="Der Name des Hauses oder Raums." errorId="event-location-error" class="sm:col-span-2">
          <input type="text" maxlength="120" {...input('location')} />
        </Field>
        <Field for="event-street" label="Straße und Hausnummer" optional errorId="event-street-error" class="sm:col-span-2">
          <input type="text" maxlength="120" autocomplete="off" {...input('street')} />
        </Field>
        <Field for="event-postal_code" label="PLZ" optional errorId="event-postal_code-error">
          <input type="text" inputmode="numeric" maxlength="10" autocomplete="off" {...input('postal_code')} />
        </Field>
        <Field for="event-city" label="Stadt" optional errorId="event-city-error">
          <input type="text" maxlength="80" autocomplete="off" {...input('city')} />
        </Field>
        <Field
          for="event-location_details"
          label="Treffpunkt"
          optional
          hint="Zum Beispiel: Eingang im Hof, zweiter Stock."
          errorId="event-location_details-error"
          class="sm:col-span-2"
        >
          <input type="text" maxlength="300" {...input('location_details')} />
        </Field>
        <Field
          for="event-coordinates"
          label="Koordinaten für die Karte"
          optional
          hint="Breite, Länge – so wie die Karten-App sie kopiert: 48.8817, 12.5731"
          errorId="event-coordinates-error"
          class="sm:col-span-2"
        >
          <input type="text" inputmode="decimal" maxlength="60" autocomplete="off" {...input('coordinates')} />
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
        <button type="submit" class={cx(button({ size: 'lg' }), 'sm:w-fit')}>
          {submit}
        </button>
        <FormStatus form="event" />
      </div>
    </form>
  )
}
