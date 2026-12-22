/** The participant's confirmation, with the calendar link and their cancel link. */
import site from '@data/site.json'
import type { EventRecord } from '@lib/event'
import { escapeHtml as e } from '@lib/html'
import type { Person } from '@lib/registration'
import { config } from '@server/config'
import type { Message } from '@server/mailer'

import { button, cancelLine, contactLink, dateCard, eventPageLine, lines, link, mailHtml, PARAGRAPH, participantFooter, signOff, textDetail } from './frame'

const heading = (text: string): string =>
  `<h2 class="em-serif" style="margin:36px 0 12px;font-family:'Big Shoulders Display','Arial Narrow',Arial,sans-serif;font-size:26px;font-weight:800;line-height:1.25;color:#1a1d1c;">${text}</h2>`

export const registrationConfirmation = (ev: EventRecord, p: Person, cancelUrl: string): Message => {
  const subject = `Anmeldebestätigung: ${ev.title}`
  const icsUrl = `${config.APP_URL}/api/public/events/${ev.slug}/ics`

  return {
    to: p.email,
    subject,
    html: mailHtml({
      subject,
      preview: 'Dein Platz ist reserviert. Treffpunkt und Uhrzeit stehen in dieser Mail.',
      label: 'Anmeldung bestätigt',
      title: 'Dein Platz ist reserviert',
      body: `<p class="em-sans" style="${PARAGRAPH}">Hallo ${e(p.first_name)}, du bist für <strong style="font-weight:600;color:#1a1d1c;">„${e(ev.title)}“</strong> angemeldet.</p>

${dateCard(ev)}

<!-- The one action: square, as everything you press on the site -->
${button(icsUrl, 'In den Kalender eintragen', '0 0 30px')}
${
  ev.description
    ? `${heading('Was dich erwartet')}
<p class="em-sans" style="${PARAGRAPH}white-space:pre-line;">${e(ev.description)}</p>
`
    : ''
}${heading('Vor dem Treffen')}
<p class="em-sans" style="${PARAGRAPH}">Komm gern ein paar Minuten früher, damit wir gemeinsam anfangen können. Du brauchst nichts vorzubereiten. Falls dir etwas dazwischenkommt, ${cancelUrl ? link(cancelUrl, 'sag hier ab', true) : `schreib mir kurz an ${contactLink()}`}. Dann wird dein Platz wieder frei.</p>
${eventPageLine(ev)}
${signOff('Bis zum Treffen')}`,
      footer: participantFooter(p.email),
    }),
    text: lines(
      `Hallo ${p.first_name}, dein Platz ist reserviert.`,
      '',
      textDetail(ev),
      '',
      cancelLine(cancelUrl),
      '',
      'Bis zum Treffen',
      'Markus',
      site.siteName,
    ),
  }
}
