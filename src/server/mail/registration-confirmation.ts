/** The participant's confirmation. */
import { escapeHtml as e } from '@lib/html'
import { button, type DateCard, dateCard, eventPageLine, link, mailHtml, PARAGRAPH, participantFooter, signOff } from './frame'

interface RegistrationConfirmationHtmlData extends DateCard {
  cancelUrl: string
  contactEmail: string
  description: string
  eventTitle: string
  eventUrl: string
  firstName: string
  icsUrl: string
  recipientEmail: string
  subject: string
}

const heading = (text: string): string =>
  `<h2 class="em-serif" style="margin:36px 0 12px;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:26px;font-weight:800;line-height:1.25;color:#1a1d1c;">${text}</h2>`

export const registrationConfirmationHtml = (d: RegistrationConfirmationHtmlData): string =>
  mailHtml({
    subject: d.subject,
    preview: 'Dein Platz ist reserviert. Treffpunkt und Uhrzeit stehen in dieser Mail.',
    label: 'Anmeldung bestätigt',
    title: 'Dein Platz ist reserviert',
    body: `<p class="em-sans" style="${PARAGRAPH}">Hallo ${e(d.firstName)}, du bist für <strong style="font-weight:600;color:#1a1d1c;">„${e(d.eventTitle)}“</strong> angemeldet.</p>

${dateCard(d)}

<!-- The one action: square, as everything you press on the site -->
${button(d.icsUrl, 'In den Kalender eintragen', '0 0 30px')}
${
  d.description
    ? `${heading('Was dich erwartet')}
<p class="em-sans" style="${PARAGRAPH}white-space:pre-line;">${e(d.description)}</p>
`
    : ''
}${heading('Vor dem Treffen')}
<p class="em-sans" style="${PARAGRAPH}">Komm gern ein paar Minuten früher, damit wir gemeinsam anfangen können. Du brauchst nichts vorzubereiten. Falls dir etwas dazwischenkommt, ${d.cancelUrl ? link(d.cancelUrl, 'sag hier ab', true) : `schreib mir kurz an ${link(`mailto:${d.contactEmail}`, e(d.contactEmail), true)}`}. Dann wird dein Platz wieder frei.</p>
${eventPageLine(d.eventUrl)}
${signOff('Bis zum Treffen')}`,
    footer: participantFooter(d.contactEmail, d.recipientEmail),
  })
