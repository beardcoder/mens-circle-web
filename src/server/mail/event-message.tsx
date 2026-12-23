/**
 * A message the host writes to everyone on an evening's list (the back office,
 * "Nachricht an die Teilnehmer"), in the frame of the other participant mails.
 */
import type { EventRecord } from '@lib/event'
import type { Person } from '@lib/registration'
import { textBlocks } from '@lib/text'
import { formatDateLong, formatTimeRange } from '@lib/time'
import type { Message } from '@server/mailer'

import { cancelLine, eventUrl, lines, mailHtml, MailLink, PARAGRAPH, ParticipantFooter, SANS, SignOff, textDetail } from './frame'

/** The host's plain text as mail paragraphs and lists. */
const MessageText = ({ text }: { text: string }) => (
  <>
    {textBlocks(text).map((block) =>
      block.list ? (
        <ul class="em-sans" style={`${PARAGRAPH}padding-left:22px;`}>
          {block.lines.map((line) => (
            <li style="margin:0 0 6px;">{line}</li>
          ))}
        </ul>
      ) : (
        <p class="em-sans" style={PARAGRAPH}>
          {block.lines.map((line, index) => (
            <>
              {index > 0 && <br />}
              {line}
            </>
          ))}
        </p>
      ),
    )}
  </>
)

export const eventMessage = (ev: EventRecord, p: Person, subject: string, body: string, cancelUrl: string): Message => {
  const timeRange = formatTimeRange(ev.start_time, ev.end_time)

  return {
    to: p.email,
    subject,
    html: mailHtml({
      subject,
      preview: body.replace(/\s+/g, ' ').trim().slice(0, 110),
      label: 'Nachricht zum Termin',
      title: subject,
      body: (
        <>
          <p class="em-sans" style={PARAGRAPH}>
            Hallo {p.first_name},
          </p>
          <MessageText text={body} />
          <p class="em-sans" style={`margin:24px 0 18px;font-family:${SANS};font-size:15px;line-height:1.65;color:#565755;`}>
            Es geht um <MailLink href={eventUrl(ev)}>{ev.title}</MailLink> am {formatDateLong(ev.event_date)}
            {timeRange && `, ${timeRange}`}.
            {cancelUrl && (
              <>
                {' '}
                Falls dir etwas dazwischenkommt,{' '}
                <MailLink href={cancelUrl} nowrap>
                  sag hier ab
                </MailLink>
                .
              </>
            )}
          </p>
          <SignOff>Viele Grüße</SignOff>
        </>
      ),
      footer: <ParticipantFooter email={p.email} />,
    }),
    text: lines(`Hallo ${p.first_name},`, '', body.trim(), '', 'Viele Grüße', 'Markus', '', textDetail(ev), '', cancelLine(cancelUrl)),
  }
}
