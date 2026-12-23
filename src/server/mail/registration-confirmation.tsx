/** The participant's confirmation, with the calendar link and their cancel link. */
import type { PropsWithChildren } from 'hono/jsx'

import site from '@data/site.json'
import type { EventRecord } from '@lib/event'
import type { Person } from '@lib/registration'
import { config } from '@server/config'
import type { Message } from '@server/mailer'

import {
  cancelLine,
  ContactLink,
  DateCard,
  DISPLAY,
  EventPageLine,
  lines,
  MailButton,
  mailHtml,
  MailLink,
  PARAGRAPH,
  ParticipantFooter,
  SignOff,
  textDetail,
} from './frame'

const Heading = ({ children }: PropsWithChildren) => (
  <h2 class="em-serif" style={`margin:36px 0 12px;font-family:${DISPLAY};font-size:26px;font-weight:800;line-height:1.25;color:#1a1d1c;`}>
    {children}
  </h2>
)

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
      body: (
        <>
          <p class="em-sans" style={PARAGRAPH}>
            Hallo {p.first_name}, du bist für <strong style="font-weight:600;color:#1a1d1c;">„{ev.title}“</strong> angemeldet.
          </p>
          <DateCard ev={ev} />
          <MailButton href={icsUrl} margin="0 0 30px">
            In den Kalender eintragen
          </MailButton>
          {ev.description && (
            <>
              <Heading>Was dich erwartet</Heading>
              <p class="em-sans" style={`${PARAGRAPH}white-space:pre-line;`}>
                {ev.description}
              </p>
            </>
          )}
          <Heading>Vor dem Treffen</Heading>
          <p class="em-sans" style={PARAGRAPH}>
            Komm gern ein paar Minuten früher, damit wir gemeinsam anfangen können. Du brauchst nichts vorzubereiten. Falls dir etwas dazwischenkommt,{' '}
            {cancelUrl ? (
              <MailLink href={cancelUrl} nowrap>
                sag hier ab
              </MailLink>
            ) : (
              <>
                schreib mir kurz an <ContactLink />
              </>
            )}
            . Dann wird dein Platz wieder frei.
          </p>
          <EventPageLine ev={ev} />
          <SignOff>Bis zum Treffen</SignOff>
        </>
      ),
      footer: <ParticipantFooter email={p.email} />,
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
