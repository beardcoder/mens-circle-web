/* eslint-disable no-console */
/** The dates by mail (`newsletter.*`), for the visitor; listmonk keeps the list, its double opt-in and the campaigns. */
import { createHash } from 'node:crypto'

import { z } from 'zod'

import { visitorEmail, website } from '@lib/fields'
import { config, listmonkConfigured } from '@server/config'

import { refuse } from './guards'

/** The form below the dates. */
export const subscribeFields = z.object({ email: visitorEmail, website })

const SUBSCRIBED = 'Schau in dein Postfach und klicke auf den Bestätigungslink. Dann bekommst du die neuen Termine per E-Mail.'
const FAILED = 'Ich konnte deine Adresse gerade nicht in den Verteiler aufnehmen. Versuch es später noch einmal.'

/** An address as logs may show it: a short hash that matches across lines, never the address. */
const logId = (email: string): string => `subscriber#${createHash('sha256').update(email.trim().toLowerCase()).digest('hex').slice(0, 10)}`

/** listmonk's answer to adding the address to the lists (it sends the double opt-in), or null when it could not be asked. */
const addSubscriber = async (email: string): Promise<number | null> => {
  try {
    const res = await fetch(`${config.LISTMONK_URL}/api/subscribers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `token ${config.LISTMONK_API_USER}:${config.LISTMONK_API_TOKEN}` },
      // listmonk insists on a name, so the subscriber is stored under the address.
      body: JSON.stringify({ email, name: email, status: 'enabled', lists: config.LISTMONK_LIST_IDS, preconfirm_subscriptions: false }),
      signal: AbortSignal.timeout(15_000),
    })

    await res.body?.cancel()

    return res.status
  } catch (err) {
    console.error('[listmonk] request failed', String(err))

    return null
  }
}

export const newsletter = {
  async subscribe({ email, website: honeypot }: z.output<typeof subscribeFields>) {
    if (honeypot?.trim()) return { message: SUBSCRIBED }

    if (!listmonkConfigured()) {
      console.error('[listmonk] not configured — set LISTMONK_URL / API_USER / API_TOKEN / LIST_IDS')

      throw refuse(502, FAILED)
    }

    const status = await addSubscriber(email)

    // An address already on the list (409) reads the same: the form never tells who subscribed.
    if (status !== null && ((status >= 200 && status < 300) || status === 409)) return { message: SUBSCRIBED }

    if (status !== null) console.error('[listmonk] subscribe rejected', logId(email), status)

    throw refuse(502, FAILED)
  },
}
