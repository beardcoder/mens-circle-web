/* eslint-disable no-console */
/** The newsletter sign-up: listmonk keeps the list, its double opt-in and the campaigns. */
import { createHash } from 'node:crypto'

import { config, listmonkConfigured } from '@server/config'

/** An address as logs may show it: a short hash that matches across lines, never the address. */
const logId = (email: string): string => `subscriber#${createHash('sha256').update(email.trim().toLowerCase()).digest('hex').slice(0, 10)}`

/** Adds the address to the lists (listmonk sends the double opt-in); `exists` when it is on them already. */
export const subscribeToNewsletter = async (email: string): Promise<'subscribed' | 'exists' | 'error'> => {
  if (!listmonkConfigured()) {
    console.error('[listmonk] not configured — set LISTMONK_URL / API_USER / API_TOKEN / LIST_IDS')

    return 'error'
  }

  let status: number

  try {
    const res = await fetch(`${config.LISTMONK_URL}/api/subscribers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `token ${config.LISTMONK_API_USER}:${config.LISTMONK_API_TOKEN}` },
      // listmonk insists on a name, so the subscriber is stored under the address.
      body: JSON.stringify({ email, name: email, status: 'enabled', lists: config.LISTMONK_LIST_IDS, preconfirm_subscriptions: false }),
      signal: AbortSignal.timeout(15_000),
    })

    status = res.status
    await res.body?.cancel()
  } catch (err) {
    console.error('[listmonk] request failed', String(err))

    return 'error'
  }

  if (status >= 200 && status < 300) return 'subscribed'

  // listmonk answers 409 when the address exists.
  if (status === 409) return 'exists'

  console.error('[listmonk] subscribe rejected', logId(email), status)

  return 'error'
}
