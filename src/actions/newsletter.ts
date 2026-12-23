/* eslint-disable no-console */
import { createHash } from 'node:crypto'

import { z } from 'zod'

import { visitorEmail, website } from './fields'
import { config, listmonkConfigured } from '@server/config'
import { postToListmonk } from '@server/mailer'

import { refuse } from './guards'

export const subscribeFields = z.object({ email: visitorEmail, website })

const SUBSCRIBED = 'Schau in dein Postfach und klicke auf den Bestätigungslink. Dann bekommst du die neuen Termine per E-Mail.'
const FAILED = 'Ich konnte deine Adresse gerade nicht in den Verteiler aufnehmen. Versuch es später noch einmal.'

const logId = (email: string): string => `subscriber#${createHash('sha256').update(email.trim().toLowerCase()).digest('hex').slice(0, 10)}`

const addSubscriber = async (email: string): Promise<number | null> => {
  try {
    return await postToListmonk('subscribers', { email, name: email, status: 'enabled', lists: config.LISTMONK_LIST_IDS, preconfirm_subscriptions: false })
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

    if (status !== null && ((status >= 200 && status < 300) || status === 409)) return { message: SUBSCRIBED }

    if (status !== null) console.error('[listmonk] subscribe rejected', logId(email), status)

    throw refuse(502, FAILED)
  },
}
