import Form, { Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'

interface Props {
  action: string
  record: string
  label: string
  look: string
  class?: string
}

function Action({ action, record, label, look, class: className }: Props) {
  return (
    <Form action={action} note class={className}>
      <input type="hidden" name="id" value={record} />
      <Submit class={look}>{label}</Submit>
    </Form>
  )
}

export default island('Action', Action)
