/**
 * A voice's text, name and addition, as client components: a stored one to edit (and
 * delete: a form of its own, `<id>-remove`, whose button sits beside Speichern), and a
 * new one the host types in, published at once (NewVoiceForm).
 */
import { button, control, cx } from '@lib/ui'

import Field from '@components/shared/Field'
import Form, { FormStatus, Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'

interface Voice {
  quote: string
  name: string
  role: string
}

/** The three fields, each with its error line under it. */
function VoiceFields({ id, voice, hints }: { id: string; voice: Voice; hints: { quote?: string; role?: string } }) {
  const field = (name: string) => ({ id: `${id}-${name}`, name, 'aria-describedby': `${id}-${name}-error` })

  return (
    <>
      <Field for={`${id}-quote`} label="Text" hint={hints.quote} name="quote">
        <textarea {...field('quote')} required minlength={10} maxlength={1000} rows={6} class={control('sm', 'multiline')}>
          {voice.quote}
        </textarea>
      </Field>
      <Field for={`${id}-name`} label="Name" optional name="name">
        <input {...field('name')} type="text" maxlength={100} value={voice.name} class={control('sm')} />
      </Field>
      <Field for={`${id}-role`} label="Zusatz" optional hint={hints.role} name="role">
        <input {...field('role')} type="text" maxlength={100} value={voice.role} class={control('sm')} />
      </Field>
    </>
  )
}

function VoiceForm({ voice }: { voice: Voice & { id: string } }) {
  const id = `voice-${voice.id}`

  return (
    <>
      <Form id={id} action="/admin/api/stimme/speichern" name="voice" class="mt-3 grid max-w-form gap-4">
        <input type="hidden" name="id" value={voice.id} />
        <VoiceFields id={id} voice={voice} hints={{ role: 'Zum Beispiel: seit 2025 dabei.' }} />
        <div class="flex flex-wrap gap-3">
          <Submit class={button({ size: 'sm' })}>Speichern</Submit>
          <button type="submit" form={`${id}-remove`} class={button({ variant: 'secondary', size: 'sm' })}>
            Endgültig löschen
          </button>
        </div>
        <FormStatus />
      </Form>
      <Form id={`${id}-remove`} action="/admin/api/stimme/loeschen" name="voice-remove" note>
        <input type="hidden" name="id" value={voice.id} />
      </Form>
    </>
  )
}

function NewVoice() {
  return (
    <Form id="new" action="/admin/api/stimme/anlegen" name="voice-create" class="mt-3 grid gap-4">
      <VoiceFields
        id="new"
        voice={{ quote: '', name: '', role: '' }}
        hints={{ quote: 'Wörtlich, so wie er gesagt oder geschrieben wurde. Wird gleich veröffentlicht.' }}
      />
      <Submit class={cx(button({ size: 'sm' }), 'w-fit')}>Eintragen</Submit>
      <FormStatus />
    </Form>
  )
}

export default island('VoiceForm', VoiceForm)

export const NewVoiceForm = island('NewVoiceForm', NewVoice)
