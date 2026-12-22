/**
 * A message the host writes to everyone on an evening's list (the back office,
 * "Nachricht an die Teilnehmer"), in the frame of the other participant mails.
 */
import type { EventRecord } from '@lib/event'
import { escapeHtml as e } from '@lib/html'
import type { Person } from '@lib/registration'
import { textBlocks } from '@lib/text'
import { formatDateLong, formatTimeRange } from '@lib/time'
import type { Message } from '@server/mailer'

import { cancelLine, eventUrl, lines, link, mailHtml, PARAGRAPH, participantFooter, signOff, textDetail } from './frame'

/** The host's plain text as mail paragraphs and lists, escaped. */
const bodyHtml = (text: string): string =>
  textBlocks(text)
    .map((block) =>
      block.list
        ? `<ul class="em-sans" style="${PARAGRAPH}padding-left:22px;">${block.lines.map((line) => `<li style="margin:0 0 6px;">${e(line)}</li>`).join('')}</ul>`
        : `<p class="em-sans" style="${PARAGRAPH}">${block.lines.map((line) => e(line)).join('<br>')}</p>`,
    )
    .join('\n')

export const eventMessage = (ev: EventRecord, p: Person, subject: string, body: string, cancelUrl: string): Message => {
  const timeRange = formatTimeRange(ev.start_time, ev.end_time)

  return {
    to: p.email,
    subject,
    html: mailHtml({
      subject,
      // The first words, shown by mail clients beside the subject.
      preview: e(body.replace(/\s+/g, ' ').trim().slice(0, 110)),
      label: 'Nachricht zum Termin',
      title: e(subject),
      body: `<p class="em-sans" style="${PARAGRAPH}">Hallo ${e(p.first_name)},</p>
${bodyHtml(body)}
<p class="em-sans" style="margin:24px 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#565755;">Es geht um ${link(eventUrl(ev), e(ev.title))} am ${e(formatDateLong(ev.event_date))}${timeRange ? `, ${e(timeRange)}` : ''}.${cancelUrl ? ` Falls dir etwas dazwischenkommt, ${link(cancelUrl, 'sag hier ab', true)}.` : ''}</p>
${signOff('Viele Grüße')}`,
      footer: participantFooter(p.email),
    }),
    text: lines(`Hallo ${p.first_name},`, '', body.trim(), '', 'Viele Grüße', 'Markus', '', textDetail(ev), '', cancelLine(cancelUrl)),
  }
}
