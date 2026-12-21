/** Someone seated by hand, also on a full evening: a client component. */
import { button, checkbox, control, cx } from '@lib/ui'

import Field from '@components/shared/Field'
import Form, { FormStatus, Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'

interface Props {
  event: string
  /** Whether the confirmation box starts ticked (not for an evening that is over). */
  notify: boolean
  full: boolean
}

const wide = 'sm:col-span-2 lg:col-span-1 xl:col-span-2'

/** A control's id, name and error line. */
const field = (name: string) => ({ id: `add-${name}`, name, 'aria-describedby': `add-${name}-error`, autocomplete: 'off', class: control('sm') })

function SeatForm({ event, notify, full }: Props) {
  return (
    <Form id="add" action="/admin/api/anmeldung/anlegen" name="registration-add" class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
      <input type="hidden" name="event" value={event} />
      <Field for="add-first_name" label="Vorname" name="first_name">
        <input {...field('first_name')} type="text" required maxlength={100} />
      </Field>
      <Field for="add-last_name" label="Nachname" optional name="last_name">
        <input {...field('last_name')} type="text" maxlength={100} />
      </Field>
      <Field for="add-email" label="E-Mail" name="email">
        <input {...field('email')} type="email" required maxlength={200} />
      </Field>
      <Field for="add-phone" label="Telefon" optional name="phone">
        <input {...field('phone')} type="tel" maxlength={50} />
      </Field>
      <label class={cx('flex items-start gap-3 text-base text-fg', wide)}>
        <input type="checkbox" name="notify" value="1" checked={notify} class={checkbox} />
        <span>Bestätigung per E-Mail senden</span>
      </label>
      <div class={cx('grid gap-4', wide)}>
        <Submit class={cx(button({ variant: 'secondary', size: 'sm' }), 'w-fit')}>Eintragen</Submit>
        <FormStatus />
      </div>
      {full && <p class={cx('text-sm text-fg-muted', wide)}>Der Abend ist voll. Du kannst trotzdem jemanden dazusetzen.</p>}
    </Form>
  )
}

export default island('SeatForm', SeatForm)
