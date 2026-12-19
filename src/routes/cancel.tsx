/**
 * `/anmeldung/absagen`: the signed cancel link from the participant mails. GET only
 * shows what would be cancelled (mail scanners open links); the button posts the token
 * to the `registration.cancelByLink` action, and this page shows its answer. Private:
 * never cached, never indexed, and the token is not sent on as a referrer.
 */
import { escapeHtml } from '@kitajs/html'

import site from '@data/site.json'
import type { EventRecord } from '@lib/event'
import { formAction } from '@lib/form-action'
import { holdsASeat } from '@lib/registration'
import { formatDateLong } from '@lib/time'
import { link } from '@lib/ui'
import { readCancelToken } from '@server/cancel-link'
import { findEvent, findRegistration } from '@server/db/queries'

import PageIntro from '@components/site/PageIntro'
import Button from '@components/site/ui/Button'
import SiteLayout from '@layouts/SiteLayout'

import { page, type Posted } from '../http/route'

type State = 'confirm' | 'done' | 'already' | 'invalid' | 'limited'

type Cancellation = { firstName: string; cancelled: boolean; event: EventRecord } | null

/** What a cancel link points at: the person's first name, whether the seat is already free, and the evening. */
const findCancellation = async (token: string): Promise<Cancellation> => {
  const id = await readCancelToken(token)
  const registration = id ? findRegistration(id) : null
  const event = registration ? findEvent(registration.event_id) : null

  return registration && event ? { firstName: registration.first_name, cancelled: !holdsASeat(registration.status), event } : null
}

/** What the action answered, else what the link would do. */
const stateOf = (answer: Posted | undefined, found: Cancellation): State => {
  if (answer && !answer.ok) return answer.status === 429 ? 'limited' : 'invalid'

  if (answer) return answer.message === 'cancelled' ? 'done' : answer.message === 'already' ? 'already' : 'invalid'

  return found ? (found.cancelled ? 'already' : 'confirm') : 'invalid'
}

const titles: Record<State, string> = {
  confirm: 'Anmeldung absagen?',
  done: 'Du hast abgesagt',
  already: 'Der Platz wurde schon freigegeben',
  invalid: 'Der Absagelink funktioniert nicht',
  limited: 'Gerade zu viele Anfragen',
}

/** The answer's status where it is not 200. */
const statuses: Partial<Record<State, number>> = { invalid: 404, limited: 429 }

interface Shown {
  state: State
  token: string
  firstName: string
  event: EventRecord | null
}

/** What the link would cancel, or what came of it. The first name is the visitor's own typing, so it is escaped. */
const Answer = ({ state, token, firstName, event }: Shown) => {
  const when = event ? formatDateLong(event.event_date) : ''

  return (
    <SiteLayout title={`${titles[state]} – ${site.siteName}`} robots="noindex, nofollow">
      <PageIntro
        eyebrow="Deine Anmeldung"
        title={titles[state]}
        titleId="cancel-title"
        lead={
          <>
            {state === 'confirm' && event && (
              <>
                Hallo {escapeHtml(firstName)}, du bist für „{event.title}“ am {when} angemeldet. Wenn du hier absagst, wird dein Platz wieder frei.
              </>
            )}
            {state === 'done' && <>Danke fürs Bescheidgeben. Dein Platz ist wieder frei.</>}
            {state === 'already' && event && (
              <>
                Deine Anmeldung für „{event.title}“ am {when} ist bereits abgesagt.
              </>
            )}
            {state === 'invalid' && (
              <>
                Wenn du absagen möchtest, schreib mir an{' '}
                <a class={link} href={`mailto:${site.contactEmail}`}>
                  {site.contactEmail}
                </a>
                .
              </>
            )}
            {state === 'limited' && <>Bitte versuche es in einer Stunde noch einmal.</>}
          </>
        }
      >
        {state === 'confirm' ? (
          <form method="post" action={formAction('registration.cancelByLink')} class="contents">
            <input type="hidden" name="token" value={token} />
            <Button type="submit" size="lg" class="max-sm:w-full">
              Ja, ich sage ab
            </Button>
            {event && (
              <Button href={`/event/${event.slug}`} variant="secondary" size="lg" class="max-sm:w-full">
                Zum Termin
              </Button>
            )}
          </form>
        ) : (
          <Button href="/event" variant="secondary" size="lg" class="max-sm:w-full">
            Termine ansehen
          </Button>
        )}
      </PageIntro>
      <div class="pb-section"></div>
    </SiteLayout>
  )
}

export default page({
  actions: ['registration.cancelByLink'],

  async view(ctx) {
    ctx.headers.set('Cache-Control', 'private, no-store')
    ctx.headers.set('Referrer-Policy', 'no-referrer')

    const answer = ctx.form?.action === 'registration.cancelByLink' ? ctx.form : undefined
    const token = answer ? (answer.values.token ?? '') : (ctx.url.searchParams.get('token') ?? '')
    const found = await findCancellation(token)
    const state = stateOf(answer, found)

    ctx.status = statuses[state] ?? 200

    return <Answer state={state} token={token} firstName={found?.firstName || 'du'} event={found?.event ?? null} />
  },
})
