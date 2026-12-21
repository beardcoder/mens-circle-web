/** The host's note on a registration, a client component; a refusal shows in the page's note line. */
import { button, control } from '@lib/ui'

import Form, { Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'

function NoteForm({ record, note }: { record: string; note: string }) {
  return (
    <Form action="/admin/api/anmeldung/notiz" name="registration-note" note class="grid gap-2">
      <input type="hidden" name="id" value={record} />
      <label for={`note-${record}`} class="text-sm font-bold text-fg">
        Notiz (nur für dich)
      </label>
      <div class="flex gap-2">
        <input id={`note-${record}`} name="note" type="text" maxlength={1000} value={note} class={control('sm')} />
        <Submit class={button({ variant: 'secondary', size: 'sm' })}>Sichern</Submit>
      </div>
    </Form>
  )
}

export default island('NoteForm', NoteForm)
