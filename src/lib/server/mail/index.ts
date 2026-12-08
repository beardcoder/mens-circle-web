/**
 * The participant and admin mails as finished messages for `deliver` (mailer.ts).
 * The HTML comes from the designed templates beside this file; the text part says
 * the same in a few lines.
 */
import site from '../../../data/site.json'
import type { EventRecord } from '../../shared/event-row'
import { fullAddress } from '../../shared/format'
import { formatDateLong, formatDateShort, formatTimeRange } from '../../shared/time'
import { config } from '../config'
import type { Message } from '../mailer'
import { type Person } from '../stores'
import { adminNotificationHtml } from './admin-notification'
import { eventMessageHtml, messageBodyHtml } from './event-message'
import { eventReminderHtml } from './event-reminder'
import { registrationConfirmationHtml } from './registration-confirmation'

/** The person behind a registration, as the mails address them. */
export type Participant = Person

const eventUrl = (ev: EventRecord): string => `${config.APP_URL}/event/${ev.slug}`

/** "Donnerstag," and "26. November 2026": the templates keep each on one line, so a narrow mail breaks after the weekday. */
const dateParts = (day: string): { dateWeekday: string; dateDay: string } => {
  const [weekday, ...rest] = formatDateLong(day).split(', ')

  return rest.length ? { dateWeekday: `${weekday},`, dateDay: rest.join(', ') } : { dateWeekday: '', dateDay: '' }
}

/** Everything a participant needs to come. */
const eventDetail = (ev: EventRecord) => ({
  eventTitle: ev.title,
  eventUrl: eventUrl(ev),
  dateLong: formatDateLong(ev.event_date),
  ...dateParts(ev.event_date),
  timeRange: formatTimeRange(ev.start_time, ev.end_time),
  location: ev.location,
  address: fullAddress({ street: ev.street, postalCode: ev.postal_code, city: ev.city }),
  locationDetails: ev.location_details,
  costBasis: ev.cost_basis,
})

const lines = (...parts: Array<string | false>): string => parts.filter((part) => part !== false).join('\n')

const textDetail = (ev: EventRecord): string => {
  const d = eventDetail(ev)

  return lines(
    `${d.eventTitle}: ${d.dateLong}${d.timeRange ? `, ${d.timeRange}` : ''}`,
    !!d.location && `Ort: ${d.location}`,
    !!d.address && `Adresse: ${d.address}`,
    !!d.locationDetails && `Treffpunkt: ${d.locationDetails}`,
    !!d.costBasis && `Beitrag: ${d.costBasis}`,
    `Terminseite: ${d.eventUrl}`,
  )
}

const cancelLine = (cancelUrl: string): string =>
  cancelUrl ? `Falls dir etwas dazwischenkommt, sag hier ab: ${cancelUrl}` : `Falls dir etwas dazwischenkommt, schreib mir an ${config.CONTACT_EMAIL}.`

/** The participant's confirmation, with the calendar link and their cancel link. */
export const registrationConfirmation = (ev: EventRecord, p: Participant, cancelUrl: string): Message => {
  const subject = `Anmeldebestätigung: ${ev.title}`

  return {
    to: p.email,
    subject,
    html: registrationConfirmationHtml({
      subject,
      firstName: p.firstName,
      recipientEmail: p.email,
      contactEmail: config.CONTACT_EMAIL,
      cancelUrl,
      icsUrl: `${config.APP_URL}/api/public/events/${ev.slug}/ics`,
      description: ev.description,
      ...eventDetail(ev),
    }),
    text: lines(
      `Hallo ${p.firstName}, dein Platz ist reserviert.`,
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

/** The reminder the evening before ("morgen") or on the day ("heute"). */
export const eventReminder = (ev: EventRecord, p: Participant, isToday: boolean, cancelUrl: string): Message => {
  const whenWord = isToday ? 'heute' : 'morgen'
  const subject = `Erinnerung für ${whenWord}: ${ev.title}`

  return {
    to: p.email,
    subject,
    html: eventReminderHtml({
      subject,
      firstName: p.firstName,
      recipientEmail: p.email,
      contactEmail: config.CONTACT_EMAIL,
      cancelUrl,
      whenWord,
      whenWordCap: isToday ? 'Heute' : 'Morgen',
      closingWord: isToday ? 'gleich' : 'morgen',
      ...eventDetail(ev),
    }),
    text: lines(
      `Hallo ${p.firstName}, wir treffen uns ${whenWord} zu „${ev.title}“.`,
      '',
      textDetail(ev),
      '',
      cancelLine(cancelUrl),
      '',
      `Bis ${isToday ? 'gleich' : 'morgen'}`,
      'Markus',
    ),
  }
}

/** The admin's note of a new registration. */
export const adminNotification = (ev: EventRecord, p: Participant, taken: number): Message => {
  const subject = `Neue Anmeldung: ${ev.title}`
  const participantName = `${p.firstName} ${p.lastName}`.trim()
  const adminUrl = `${config.APP_URL}/admin/termine/${ev.id}`

  return {
    to: config.MAIL_ADMIN_ADDRESS,
    subject,
    html: adminNotificationHtml({
      subject,
      eventTitle: ev.title,
      participantName,
      participantEmail: p.email,
      participantPhone: p.phone,
      dateShort: formatDateShort(ev.event_date),
      timeRange: formatTimeRange(ev.start_time, ev.end_time),
      location: ev.location,
      activeCount: taken,
      maxParticipants: ev.max_participants,
      statusLabel: 'Angemeldet',
      adminUrl,
    }),
    text: lines(
      `${participantName} <${p.email}>${p.phone ? `, ${p.phone}` : ''}`,
      `hat sich angemeldet für ${ev.title} am ${formatDateShort(ev.event_date)}.`,
      `Belegt: ${taken} von ${ev.max_participants}`,
      adminUrl,
    ),
  }
}

/** What the host writes to everyone on an evening's list. */
export const eventMessage = (ev: EventRecord, p: Participant, subject: string, body: string, cancelUrl: string): Message => {
  const d = eventDetail(ev)

  return {
    to: p.email,
    subject,
    html: eventMessageHtml({
      subject,
      preview: body.replace(/\s+/g, ' ').trim().slice(0, 110),
      firstName: p.firstName,
      recipientEmail: p.email,
      contactEmail: config.CONTACT_EMAIL,
      cancelUrl,
      bodyHtml: messageBodyHtml(body),
      eventTitle: d.eventTitle,
      eventUrl: d.eventUrl,
      dateLong: d.dateLong,
      timeRange: d.timeRange,
    }),
    text: lines(`Hallo ${p.firstName},`, '', body.trim(), '', 'Viele Grüße', 'Markus', '', textDetail(ev), '', cancelLine(cancelUrl)),
  }
}
