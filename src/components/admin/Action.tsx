/**
 * A write of one button (publish, withdraw, cancel, delete …), a client component: it
 * posts the record's id to its handler, which sends the browser to the next page with
 * its note; a refusal shows in the page's note line.
 */
import Form, { Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'

interface Props {
  /** The POST handler, `/admin/api/…`. */
  action: string
  /** What the form is (`data-form`). */
  name: string
  /** The id of the record it changes. */
  record: string
  label: string
  /** The button's classes (a `button()` recipe). */
  look: string
  class?: string
}

function Action({ action, name, record, label, look, class: className }: Props) {
  return (
    <Form action={action} name={name} note class={className}>
      <input type="hidden" name="id" value={record} />
      <Submit class={look}>{label}</Submit>
    </Form>
  )
}

export default island('Action', Action)
