/* eslint-disable no-console */
/**
 * Sends the site's mails through listmonk's transactional API (`POST /api/tx`). The
 * site renders each mail itself (`server/mail/`); one listmonk template
 * (`listmonk-templates/tx-site-mail.html`, `LISTMONK_TX_TEMPLATE_ID`) passes the HTML
 * through. `external` mode (listmonk ≥ 6.1 with `altbody`) sends to the address without
 * making it a subscriber, so participants never land in listmonk. Without the template
 * nothing leaves: the mail is named in the log (never its address) and `deliver`
 * answers false. A failed mail is logged and never fails what caused it.
 */
import site from '@data/site.json'
import { config, mailConfigured } from '@server/config'

export interface Message {
  to: string
  subject: string
  text: string
  html: string
}

type Send = (message: Message) => Promise<void>

/** A POST to listmonk's API (`/api/<path>`), answered with the status only: listmonk's error text may name an address. */
export const postToListmonk = async (path: string, body: unknown): Promise<number> => {
  const res = await fetch(`${config.LISTMONK_URL}/api/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `token ${config.LISTMONK_API_USER}:${config.LISTMONK_API_TOKEN}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })

  await res.body?.cancel()

  return res.status
}

const listmonk: Send = async (message) => {
  const status = await postToListmonk('tx', {
    subscriber_mode: 'external',
    subscriber_emails: [message.to],
    template_id: config.LISTMONK_TX_TEMPLATE_ID,
    subject: message.subject,
    data: { html: message.html },
    altbody: message.text,
    content_type: 'html',
    headers: [{ 'Reply-To': site.contactEmail }],
  })

  if (status < 200 || status > 299) throw new Error(`listmonk answered ${status}`)
}

let send: Send | null = null

/** Tests (and nothing else) replace the transport; `null` restores listmonk. */
export const useMailTransport = (transport: Send | null): void => {
  send = transport
}

/** True when listmonk took the mail. */
export const deliver = async (message: Message): Promise<boolean> => {
  if (!send && !mailConfigured()) {
    console.warn('[mail] not sent, listmonk is not configured for mails:', message.subject)

    return false
  }

  try {
    await (send ?? listmonk)(message)

    return true
  } catch (err) {
    console.error('[mail] delivery failed', message.subject, String(err))

    return false
  }
}
