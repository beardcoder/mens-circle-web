/** The reminder the evening before or on the day. */
import { escapeHtml as e } from '@lib/html'
import { type DateCard, dateCard, eventPageLine, link, mailHtml, PARAGRAPH, participantFooter, signOff } from './frame'

interface EventReminderHtmlData extends DateCard {
  cancelUrl: string
  closingWord: string
  contactEmail: string
  eventTitle: string
  eventUrl: string
  firstName: string
  recipientEmail: string
  subject: string
  whenWord: string
  whenWordCap: string
}

export const eventReminderHtml = (d: EventReminderHtmlData): string =>
  mailHtml({
    subject: d.subject,
    preview: 'Dein Termin im Männerkreis rückt näher. Hier stehen Uhrzeit und Treffpunkt.',
    label: 'Erinnerung',
    title: `${e(d.whenWordCap)} ist Männerkreis`,
    body: `<p class="em-sans" style="${PARAGRAPH}">Hallo ${e(d.firstName)}, wir treffen uns ${e(d.whenWord)} zu <strong style="font-weight:600;color:#1a1d1c;">„${e(d.eventTitle)}“</strong>.</p>

${dateCard(d)}
<p class="em-sans" style="${PARAGRAPH}">Falls dir etwas dazwischenkommt, ${d.cancelUrl ? `${link(d.cancelUrl, 'sag hier ab', true)}. Dann wird dein Platz wieder frei.` : `schreib mir an ${link(`mailto:${d.contactEmail}`, e(d.contactEmail), true)}.`}</p>
${eventPageLine(d.eventUrl)}
${signOff(`Bis ${e(d.closingWord)}`)}`,
    footer: participantFooter(d.contactEmail, d.recipientEmail),
  })
