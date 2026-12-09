/**
 * A message the host writes to everyone on an evening's list (the back office,
 * "Nachricht an die Teilnehmer"), in the frame of the other participant mails.
 */
import { escapeHtml as e } from '@lib/html'
import { textBlocks } from '@lib/text'
import { link, mailHtml, PARAGRAPH, participantFooter, signOff } from './frame'

interface EventMessageHtmlData {
  /** The host's text, already as mail paragraphs (`messageBodyHtml`). */
  bodyHtml: string
  cancelUrl: string
  contactEmail: string
  dateLong: string
  eventTitle: string
  eventUrl: string
  firstName: string
  /** The first words, shown by mail clients beside the subject. */
  preview: string
  recipientEmail: string
  subject: string
  timeRange: string
}

/** The host's plain text as mail paragraphs and lists, escaped. */
export const messageBodyHtml = (text: string): string =>
  textBlocks(text)
    .map((block) =>
      block.list
        ? `<ul class="em-sans" style="${PARAGRAPH}padding-left:22px;">${block.lines.map((line) => `<li style="margin:0 0 6px;">${e(line)}</li>`).join('')}</ul>`
        : `<p class="em-sans" style="${PARAGRAPH}">${block.lines.map((line) => e(line)).join('<br>')}</p>`,
    )
    .join('\n')

export const eventMessageHtml = (d: EventMessageHtmlData): string =>
  mailHtml({
    subject: d.subject,
    preview: e(d.preview),
    label: 'Nachricht zum Termin',
    title: e(d.subject),
    body: `<p class="em-sans" style="${PARAGRAPH}">Hallo ${e(d.firstName)},</p>
${d.bodyHtml}
<p class="em-sans" style="margin:24px 0 18px;font-family:'Public Sans','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#565755;">Es geht um ${link(d.eventUrl, e(d.eventTitle))} am ${e(d.dateLong)}${d.timeRange ? `, ${e(d.timeRange)}` : ''}.${d.cancelUrl ? ` Falls dir etwas dazwischenkommt, ${link(d.cancelUrl, 'sag hier ab', true)}.` : ''}</p>
${signOff('Viele Grüße')}`,
    footer: participantFooter(d.contactEmail, d.recipientEmail),
  })
