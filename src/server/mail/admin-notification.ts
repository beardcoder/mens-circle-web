/** The host's note of a new registration. */
import type { EventRecord } from '@lib/event'
import { escapeHtml as e } from '@lib/html'
import type { Person } from '@lib/registration'
import { formatDateShort, formatTimeRange } from '@lib/time'
import { config } from '@server/config'
import type { Message } from '@server/mailer'

import { ADMIN_FOOTER, button, lines, link, mailHtml } from './frame'

const row = (key: string, valueHtml: string): string => `      <tr>
        <td width="110" class="em-key em-sans" style="width:110px;padding:11px 12px 11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">${key}</td>
        <td class="em-sans" style="padding:11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${valueHtml}</td>
      </tr>`

const optionalRow = (key: string, value: string): string => (value ? `\n${row(key, e(value))}\n` : '')

const TABLE = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;border-bottom:1px solid #c9c7c2;">`

export const adminNotification = (ev: EventRecord, p: Person, taken: number): Message => {
  const subject = `Neue Anmeldung: ${ev.title}`
  const name = `${p.first_name} ${p.last_name}`.trim()
  const dateShort = formatDateShort(ev.event_date)
  const adminUrl = `${config.APP_URL}/admin/termine/${ev.id}`

  return {
    to: config.MAIL_ADMIN_ADDRESS,
    subject,
    html: mailHtml({
      subject,
      preview: `Neue Anmeldung: ${e(name)}`,
      label: 'Benachrichtigung',
      title: 'Neue Anmeldung.',
      body: `<p class="em-sans" style="margin:0 0 24px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.65;color:#1a1d1c;"><strong style="font-weight:600;color:#1a1d1c;">${e(ev.title)}</strong></p>
${TABLE}
${row('Name', e(name))}
${row('E-Mail', link(`mailto:${p.email}`, e(p.email), true))}
${optionalRow('Telefon', p.phone)}
${row('Status', 'Angemeldet')}
</table>
${TABLE}
${row('Datum', e(dateShort))}
${optionalRow('Uhrzeit', formatTimeRange(ev.start_time, ev.end_time))}
${optionalRow('Ort', ev.location)}
</table>
<!-- The count: open between two rules -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:2px 0 0;">
  <tr><td style="padding:22px 0;border-top:1px solid #abaaa5;border-bottom:1px solid #abaaa5;">
    <p class="em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:44px;font-weight:800;line-height:1;color:#1a1d1c;">${taken}<span style="color:#565755;font-size:24px;">&nbsp;von&nbsp;${ev.max_participants}</span></p>
    <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:#565755;">Plätzen belegt</p>
  </td></tr>
</table>

<!-- The one action: to the evening's registrations -->
${button(adminUrl, 'Anmeldungen ansehen', '28px 0 0')}
`,
      footer: ADMIN_FOOTER,
    }),
    text: lines(
      `${name} <${p.email}>${p.phone ? `, ${p.phone}` : ''}`,
      `hat sich angemeldet für ${ev.title} am ${dateShort}.`,
      `Belegt: ${taken} von ${ev.max_participants}`,
      adminUrl,
    ),
  }
}
