/** The reminder the evening before ("morgen") or on the day ("heute"). */
import type { EventRecord } from '@lib/event'
import { escapeHtml as e } from '@lib/html'
import type { Person } from '@lib/registration'
import type { Message } from '@server/mailer'

import { cancelLine, contactLink, dateCard, eventPageLine, lines, link, mailHtml, PARAGRAPH, participantFooter, signOff, textDetail } from './frame'

export const eventReminder = (ev: EventRecord, p: Person, isToday: boolean, cancelUrl: string): Message => {
  const whenWord = isToday ? 'heute' : 'morgen'
  const closingWord = isToday ? 'gleich' : 'morgen'
  const subject = `Erinnerung für ${whenWord}: ${ev.title}`

  return {
    to: p.email,
    subject,
    html: mailHtml({
      subject,
      preview: 'Dein Termin im Männerkreis rückt näher. Hier stehen Uhrzeit und Treffpunkt.',
      label: 'Erinnerung',
      title: `${isToday ? 'Heute' : 'Morgen'} ist Männerkreis`,
      body: `<p class="em-sans" style="${PARAGRAPH}">Hallo ${e(p.first_name)}, wir treffen uns ${whenWord} zu <strong style="font-weight:600;color:#1a1d1c;">„${e(ev.title)}“</strong>.</p>

${dateCard(ev)}
<p class="em-sans" style="${PARAGRAPH}">Falls dir etwas dazwischenkommt, ${cancelUrl ? `${link(cancelUrl, 'sag hier ab', true)}. Dann wird dein Platz wieder frei.` : `schreib mir an ${contactLink()}.`}</p>
${eventPageLine(ev)}
${signOff(`Bis ${closingWord}`)}`,
      footer: participantFooter(p.email),
    }),
    text: lines(
      `Hallo ${p.first_name}, wir treffen uns ${whenWord} zu „${ev.title}“.`,
      '',
      textDetail(ev),
      '',
      cancelLine(cancelUrl),
      '',
      `Bis ${closingWord}`,
      'Markus',
    ),
  }
}
