/**
 * `/anmeldung/absagen`: the signed cancel link from the participant mails. GET only
 * shows what would be cancelled (mail scanners open links); the button posts the token
 * to the `registration.cancelByLink` action, and this page shows its answer. Private:
 * never cached, never indexed, and the token is not sent on as a referrer.
 */
import site from '@data/site.json'
import { findCancellation } from '@features/registrations/server'
import { formAction } from '@lib/form-action'
import { formatDateLong } from '@lib/time'
import { link } from '@lib/ui'

import PageIntro from '@components/site/PageIntro'
import Button from '@components/site/ui/Button'
import SiteLayout from '@layouts/SiteLayout'

import { page, type Posted } from '../http/route'

type State = 'confirm' | 'done' | 'already' | 'invalid' | 'limited'

type Cancellation = Awaited<ReturnType<typeof findCancellation>>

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

export default page({
  actions: ['registration.cancelByLink'],

  async load(ctx) {
    ctx.headers.set('Cache-Control', 'private, no-store')
    ctx.headers.set('Referrer-Policy', 'no-referrer')

    const answer = ctx.form?.action === 'registration.cancelByLink' ? ctx.form : undefined
    const token = answer ? (answer.values.token ?? '') : (ctx.url.searchParams.get('token') ?? '')
    const found = await findCancellation(token)
    const state = stateOf(answer, found)

    ctx.status = statuses[state] ?? 200

    const event = found?.event ?? null

    return { state, token, firstName: found?.firstName || 'du', event, when: event ? formatDateLong(event.event_date) : '' }
  },

  view: ({ state, token, firstName, event, when }) => (
    <SiteLayout title={`${titles[state]} – ${site.siteName}`} robots="noindex, nofollow">
      <PageIntro
        eyebrow="Deine Anmeldung"
        title={titles[state]}
        titleId="cancel-title"
        lead={
          <>
            {state === 'confirm' && event && (
              <>
                Hallo {firstName}, du bist für „{event.title}“ am {when} angemeldet. Wenn du hier absagst, wird dein Platz wieder frei.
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
  ),
})
