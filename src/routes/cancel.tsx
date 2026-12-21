/**
 * `/anmeldung/absagen`: the signed cancel link from the participant mails. A visit only
 * shows what would be cancelled (mail scanners open links); the button posts the token
 * by fetch to `/api/absage`, which frees the seat and sends the browser back here with
 * `abgesagt` (a refusal, such as the rate limit, shows under the button). Private:
 * never cached, never indexed, and the token is not sent on as a referrer.
 */
import { Hono } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'

import site from '@data/site.json'
import type { EventRecord } from '@lib/event'
import type { AppEnv } from '@lib/page'
import { holdsASeat } from '@lib/registration'
import { formatDateLong } from '@lib/time'
import { link } from '@lib/ui'
import { readCancelToken } from '@server/cancel-link'
import { findEvent, findRegistration } from '@server/db/queries'

import FormStatus from '@components/site/forms/FormStatus'
import PageIntro from '@components/site/PageIntro'
import Button from '@components/site/ui/Button'

type State = 'confirm' | 'done' | 'already' | 'invalid'

type Cancellation = { firstName: string; cancelled: boolean; event: EventRecord } | null

/** What a cancel link points at: the person's first name, whether the seat is already free, and the evening. */
const findCancellation = async (token: string): Promise<Cancellation> => {
  const id = await readCancelToken(token)
  const registration = id ? findRegistration(id) : null
  const event = registration ? findEvent(registration.event_id) : null

  return registration && event ? { firstName: registration.first_name, cancelled: !holdsASeat(registration.status), event } : null
}

/** What the link would do; `justCancelled` when the handler sent the browser back here after freeing the seat. */
const stateOf = (found: Cancellation, justCancelled: boolean): State => {
  if (!found) return 'invalid'

  if (!found.cancelled) return 'confirm'

  return justCancelled ? 'done' : 'already'
}

const titles: Record<State, string> = {
  confirm: 'Anmeldung absagen?',
  done: 'Du hast abgesagt',
  already: 'Der Platz wurde schon freigegeben',
  invalid: 'Der Absagelink funktioniert nicht',
}

/** The answer's status where it is not 200. */
const statuses: Partial<Record<State, ContentfulStatusCode>> = { invalid: 404 }

interface Shown {
  state: State
  token: string
  firstName: string
  event: EventRecord | null
}

/** What the link would cancel, or what came of it. The first name is the visitor's own typing; JSX escapes it as text. */
const Answer = ({ state, token, firstName, event }: Shown) => {
  const when = event ? formatDateLong(event.event_date) : ''

  return (
    <>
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
          </>
        }
      >
        {state === 'confirm' ? (
          <form id="cancel" method="post" action="/api/absage" data-form="cancel" class="contents">
            <input type="hidden" name="token" value={token} />
            <Button type="submit" size="lg" class="max-sm:w-full">
              Ja, ich sage ab
            </Button>
            {event && (
              <Button href={`/event/${event.slug}`} variant="secondary" size="lg" class="max-sm:w-full">
                Zum Termin
              </Button>
            )}
            {/* Its own line under the buttons: a refusal (too many requests) shows here. */}
            <FormStatus form="cancel" class="basis-full" />
          </form>
        ) : (
          <Button href="/event" variant="secondary" size="lg" class="max-sm:w-full">
            Termine ansehen
          </Button>
        )}
      </PageIntro>
      <div class="pb-section"></div>
    </>
  )
}

export default new Hono<AppEnv>().get('/', async (c) => {
  c.header('Cache-Control', 'private, no-store')
  c.header('Referrer-Policy', 'no-referrer')

  const token = c.req.query('token') ?? ''
  const found = await findCancellation(token)
  const state = stateOf(found, c.req.query('abgesagt') !== undefined)

  c.status(statuses[state] ?? 200)

  return c.render(<Answer state={state} token={token} firstName={found?.firstName || 'du'} event={found?.event ?? null} />, {
    title: `${titles[state]} – ${site.siteName}`,
    robots: 'noindex, nofollow',
  })
})
