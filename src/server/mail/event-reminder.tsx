/** The reminder the evening before ("morgen") or on the day ("heute"). */
import type { EventRecord } from '@lib/event'
import type { Person } from '@lib/registration'
import type { Message } from '@server/mailer'

import { cancelLine, ContactLink, DateCard, EventPageLine, lines, mailHtml, MailLink, PARAGRAPH, ParticipantFooter, SignOff, textDetail } from './frame'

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
      body: (
        <>
          <p class="em-sans" style={PARAGRAPH}>
            Hallo {p.first_name}, wir treffen uns {whenWord} zu <strong style="font-weight:600;color:#1a1d1c;">„{ev.title}“</strong>.
          </p>
          <DateCard ev={ev} />
          <p class="em-sans" style={PARAGRAPH}>
            Falls dir etwas dazwischenkommt,{' '}
            {cancelUrl ? (
              <>
                <MailLink href={cancelUrl} nowrap>
                  sag hier ab
                </MailLink>
                . Dann wird dein Platz wieder frei.
              </>
            ) : (
              <>
                schreib mir an <ContactLink />.
              </>
            )}
          </p>
          <EventPageLine ev={ev} />
          <SignOff>Bis {closingWord}</SignOff>
        </>
      ),
      footer: <ParticipantFooter email={p.email} />,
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
