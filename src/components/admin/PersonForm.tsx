/** A person's details, a client component: a refusal marks the fields and says so under the button. */
import { button, control, cx } from '@lib/ui'

import Field from '@components/shared/Field'
import Form, { FormStatus, Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'

interface Props {
  person: { id: string; first_name: string; last_name: string; email: string; phone: string }
}

function PersonForm({ person }: Props) {
  const input = (name: 'first_name' | 'last_name' | 'email' | 'phone') => ({
    id: `person-${name}`,
    name,
    value: person[name],
    class: control('sm'),
    'aria-describedby': `person-${name}-error`,
  })

  return (
    <Form id="person" action="/admin/api/teilnehmer/speichern" name="person" class="mt-4 grid gap-4">
      <input type="hidden" name="id" value={person.id} />
      <Field for="person-first_name" label="Vorname" name="first_name">
        <input type="text" required maxlength={100} {...input('first_name')} />
      </Field>
      <Field for="person-last_name" label="Nachname" optional name="last_name">
        <input type="text" maxlength={100} {...input('last_name')} />
      </Field>
      <Field for="person-email" label="E-Mail" name="email">
        <input type="email" required maxlength={200} {...input('email')} />
      </Field>
      <Field for="person-phone" label="Telefon" optional name="phone">
        <input type="tel" maxlength={50} {...input('phone')} />
      </Field>
      <Submit class={cx(button({ size: 'sm' }), 'w-fit')}>Speichern</Submit>
      <FormStatus />
    </Form>
  )
}

export default island('PersonForm', PersonForm)
