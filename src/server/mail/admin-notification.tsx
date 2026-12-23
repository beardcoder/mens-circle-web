/** The host's note of a new registration. */
import type { PropsWithChildren } from 'hono/jsx'

import type { EventRecord } from '@lib/event'
import type { Person } from '@lib/registration'
import { formatDateShort, formatTimeRange } from '@lib/time'
import { config } from '@server/config'
import type { Message } from '@server/mailer'

import { AdminFooter, DISPLAY, lines, MailButton, mailHtml, MailLink, SANS } from './frame'

const Row = ({ name, children }: PropsWithChildren<{ name: string }>) => (
  <tr>
    <td
      width="110"
      class="em-key em-sans"
      style={`width:110px;padding:11px 12px 11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:${SANS};font-size:14px;line-height:24px;color:#565755;`}
    >
      {name}
    </td>
    <td
      class="em-sans"
      style={`padding:11px 0;border-top:1px solid #c9c7c2;vertical-align:top;font-family:${SANS};font-size:16px;line-height:24px;color:#1a1d1c;`}
    >
      {children}
    </td>
  </tr>
)

const OptionalRow = ({ name, value }: { name: string; value: string }) => (value ? <Row name={name}>{value}</Row> : null)

const Rows = ({ children }: PropsWithChildren) => (
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border={0} style="margin:0 0 28px;border-bottom:1px solid #c9c7c2;">
    {children}
  </table>
)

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
      preview: `Neue Anmeldung: ${name}`,
      label: 'Benachrichtigung',
      title: 'Neue Anmeldung.',
      body: (
        <>
          <p class="em-sans" style={`margin:0 0 24px;font-family:${SANS};font-size:17px;line-height:1.65;color:#1a1d1c;`}>
            <strong style="font-weight:600;color:#1a1d1c;">{ev.title}</strong>
          </p>
          <Rows>
            <Row name="Name">{name}</Row>
            <Row name="E-Mail">
              <MailLink href={`mailto:${p.email}`} nowrap>
                {p.email}
              </MailLink>
            </Row>
            <OptionalRow name="Telefon" value={p.phone} />
            <Row name="Status">Angemeldet</Row>
          </Rows>
          <Rows>
            <Row name="Datum">{dateShort}</Row>
            <OptionalRow name="Uhrzeit" value={formatTimeRange(ev.start_time, ev.end_time)} />
            <OptionalRow name="Ort" value={ev.location} />
          </Rows>
          {/* The count: open between two rules. */}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border={0} style="margin:2px 0 0;">
            <tr>
              <td style="padding:22px 0;border-top:1px solid #abaaa5;border-bottom:1px solid #abaaa5;">
                <p class="em-serif" style={`margin:0;font-family:${DISPLAY};font-size:44px;font-weight:800;line-height:1;color:#1a1d1c;`}>
                  {taken}
                  <span style="color:#565755;font-size:24px;">{`\u00a0von\u00a0${ev.max_participants}`}</span>
                </p>
                <p class="em-sans" style={`margin:10px 0 0;font-family:${SANS};font-size:14px;font-weight:600;line-height:1.3;color:#565755;`}>
                  Plätzen belegt
                </p>
              </td>
            </tr>
          </table>
          <MailButton href={adminUrl} margin="28px 0 0">
            Anmeldungen ansehen
          </MailButton>
        </>
      ),
      footer: <AdminFooter />,
    }),
    text: lines(
      `${name} <${p.email}>${p.phone ? `, ${p.phone}` : ''}`,
      `hat sich angemeldet für ${ev.title} am ${dateShort}.`,
      `Belegt: ${taken} von ${ev.max_participants}`,
      adminUrl,
    ),
  }
}
