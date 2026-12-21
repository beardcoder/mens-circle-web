/**
 * The button of a cancel link (`/anmeldung/absagen`), a client component: it posts the
 * token by fetch to `/api/absage`, which frees the seat and sends the browser back to
 * the page with `abgesagt`; a refusal (the rate limit) shows under the buttons.
 */
import { button, cx } from '@lib/ui'

import Form, { FormStatus, Submit } from '@components/shared/Form'
import { island } from '@components/shared/island'
import Button from '@components/site/ui/Button'

interface Props {
  token: string
  /** The evening's page, beside the button. */
  slug: string | null
}

function CancelForm({ token, slug }: Props) {
  return (
    <Form id="cancel" action="/api/absage" name="cancel" class="contents">
      <input type="hidden" name="token" value={token} />
      <Submit class={cx(button({ size: 'lg' }), 'max-sm:w-full')}>Ja, ich sage ab</Submit>
      {slug && (
        <Button href={`/event/${slug}`} variant="secondary" size="lg" class="max-sm:w-full">
          Zum Termin
        </Button>
      )}
      <FormStatus class="basis-full" />
    </Form>
  )
}

export default island('CancelForm', CancelForm)
