/** A message to everyone who holds a seat on an evening: a client component. */
import { button, control, cx } from '@lib/ui'

import Field from '@components/shared/Field'
import Form, { FormStatus, Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'

interface Props {
  event: string
  /** How many hold a seat; with none there is no one to write to. */
  seats: number
}

function MessageForm({ event, seats }: Props) {
  return (
    <Form id="message" action="/admin/api/termin/nachricht" name="message" class="mt-4 grid gap-4">
      <input type="hidden" name="event" value={event} />
      <Field for="message-subject" label="Betreff" name="subject">
        <input id="message-subject" name="subject" type="text" required maxlength={150} class={control('sm')} aria-describedby="message-subject-error" />
      </Field>
      <Field for="message-body" label="Text" hint="Die Anrede „Hallo Vorname“, dein Gruß, der Termin und der Absagelink stehen von selbst dabei." name="body">
        <textarea
          id="message-body"
          name="body"
          required
          rows={7}
          maxlength={5000}
          class={control('sm', 'multiline')}
          aria-describedby="message-body-error"
        ></textarea>
      </Field>
      <Submit disabled={seats === 0} class={cx(button({ size: 'sm' }), 'w-fit')}>
        {seats === 1 ? 'An eine Person senden' : `An ${seats} Personen senden`}
      </Submit>
      <FormStatus />
    </Form>
  )
}

export default island('MessageForm', MessageForm)
