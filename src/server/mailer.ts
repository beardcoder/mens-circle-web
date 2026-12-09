/* eslint-disable no-console */
/**
 * Sends the site's mails over SMTP (`EMAIL_SMTP_*`, nodemailer). Without a host
 * nothing leaves: the mail is named in the log (never its address) and `deliver`
 * answers false. A failed mail is logged and never fails what caused it.
 */
import { createTransport } from 'nodemailer'

import { config, smtpConfigured } from '@server/config'

export interface Message {
  to: string
  subject: string
  text: string
  html: string
}

type Send = (message: Message) => Promise<void>

const smtp = (): Send => {
  const transport = createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASS } : undefined,
  })

  return async (message) => {
    await transport.sendMail({ from: config.SMTP_FROM, replyTo: config.CONTACT_EMAIL, ...message })
  }
}

let send: Send | null = null

/** Tests (and nothing else) replace the transport; `null` restores SMTP. */
export const useMailTransport = (transport: Send | null): void => {
  send = transport
}

/** True when the mail left. */
export const deliver = async (message: Message): Promise<boolean> => {
  if (!send && !smtpConfigured()) {
    console.warn('[mail] not sent, no SMTP configured:', message.subject)

    return false
  }

  try {
    await (send ??= smtp())(message)

    return true
  } catch (err) {
    console.error('[mail] delivery failed', message.subject, String(err))

    return false
  }
}
