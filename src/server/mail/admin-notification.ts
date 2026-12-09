/** The admin's note of a new registration. */
import { escapeHtml as e } from '@lib/html'
import { ADMIN_FOOTER, button, link, mailHtml } from './frame'

interface AdminNotificationHtmlData {
  activeCount: number
  adminUrl: string
  dateShort: string
  eventTitle: string
  location: string
  maxParticipants: number
  participantEmail: string
  participantName: string
  participantPhone: string
  statusLabel: string
  subject: string
  timeRange: string
}

const row = (key: string, valueHtml: string): string => `      <tr>
        <td width="110" class="em-key em-sans" style="width:110px;padding:11px 12px 11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:24px;color:#565755;">${key}</td>
        <td class="em-sans" style="padding:11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:24px;color:#1a1d1c;">${valueHtml}</td>
      </tr>`

const optionalRow = (key: string, value: string): string => (value ? `\n${row(key, e(value))}\n` : '')

const TABLE = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;border-bottom:1px solid #c9c7c2;">`

export const adminNotificationHtml = (d: AdminNotificationHtmlData): string =>
  mailHtml({
    subject: d.subject,
    preview: `Neue Anmeldung: ${e(d.participantName)}`,
    label: 'Benachrichtigung',
    title: 'Neue Anmeldung.',
    body: `<p class="em-sans" style="margin:0 0 24px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:17px;line-height:1.65;color:#1a1d1c;"><strong style="font-weight:600;color:#1a1d1c;">${e(d.eventTitle)}</strong></p>
${TABLE}
${row('Name', e(d.participantName))}
${row('E-Mail', link(`mailto:${d.participantEmail}`, e(d.participantEmail), true))}
${optionalRow('Telefon', d.participantPhone)}
${row('Status', e(d.statusLabel))}
</table>
${TABLE}
${row('Datum', e(d.dateShort))}
${optionalRow('Uhrzeit', d.timeRange)}
${optionalRow('Ort', d.location)}
</table>
<!-- The count: open between two rules -->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:2px 0 0;">
  <tr><td style="padding:22px 0;border-top:1px solid #abaaa5;border-bottom:1px solid #abaaa5;">
    <p class="em-serif" style="margin:0;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:44px;font-weight:800;line-height:1;color:#1a1d1c;">${d.activeCount}<span style="color:#565755;font-size:24px;">&nbsp;von&nbsp;${d.maxParticipants}</span></p>
    <p class="em-sans" style="margin:10px 0 0;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.3;color:#565755;">Plätzen belegt</p>
  </td></tr>
</table>

<!-- The one action: to the evening's registrations -->
${button(d.adminUrl, 'Anmeldungen ansehen', '28px 0 0')}
`,
    footer: ADMIN_FOOTER,
  })
