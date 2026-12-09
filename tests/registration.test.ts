import { beforeEach, expect, test } from 'bun:test'

import { deleteEvent } from '../src/features/events/server/delete-event'
import { setEventPublished } from '../src/features/events/server/publish-event'
import { findEvent } from '../src/features/events/server/queries'
import { createEvent } from '../src/features/events/server/save-event'
import { suggestEvent } from '../src/features/events/server/suggest-event'
import { eventFields, eventFormValues, type EventInput, toEventInput } from '../src/features/events/validation'
import { listMessages } from '../src/features/messages/server/queries'
import { sendEventMessage } from '../src/features/messages/server/send-event-message'
import { listParticipants } from '../src/features/participants/server/queries'
import { personFields, toPerson } from '../src/features/participants/validation'
import { cancelUrlFor } from '../src/features/registrations/server/cancel-link'
import { cancelByLink, cancelRegistration, restoreRegistration } from '../src/features/registrations/server/cancel-registration'
import { deleteOldRegistrations } from '../src/features/registrations/server/delete-old-registrations'
import { deleteRegistration, noteRegistration } from '../src/features/registrations/server/edit-registration'
import { listRegistrations } from '../src/features/registrations/server/queries'
import { sendDueReminders } from '../src/features/registrations/server/reminders'
import { registerForEvent, seatByHand } from '../src/features/registrations/server/sign-up'
import { phoneLinks } from '../src/lib/format'
import { textToHtml } from '../src/lib/text'
import { config } from '../src/server/config'
import { openDatabase, useDatabase } from '../src/server/db/client'
import { type Message, useMailTransport } from '../src/server/mailer'

// The whole logic against an in-memory database and a mail transport that only collects.

config.CANCEL_LINK_SECRET = 'registration-test-secret-of-32-characters'
config.MAIL_ADMIN_ADDRESS = 'admin@example.invalid'

let sent: Message[]

const evening = (day: string, overrides: Partial<EventInput> = {}): EventInput => ({
  title: 'Männerkreis',
  description: '',
  event_date: day,
  start_time: '19:00',
  end_time: '21:30',
  location: 'Gemeindehaus',
  location_details: '',
  street: '',
  postal_code: '',
  city: 'Straubing',
  latitude: null,
  longitude: null,
  max_participants: 2,
  cost_basis: '',
  is_published: true,
  ...overrides,
})

let ev: string

const signUp = (first: string, eventId = ev) => registerForEvent(eventId, { firstName: first, lastName: 'Test', email: `${first}@Example.invalid`, phone: '' })

/** A person as the back office's form reads him. */
const typed = (fields: Record<string, string>) => {
  const parsed = personFields.safeParse(fields)

  return parsed.success ? toPerson(parsed.data) : null
}

beforeEach(() => {
  useDatabase(openDatabase(':memory:'))
  sent = []
  useMailTransport(async (message) => void sent.push(message))
  ev = createEvent(evening('2099-01-01'))
})

test('a sign-up takes a seat and mails the participant and the host', async () => {
  const message = await signUp('Anton')
  const [registration] = listRegistrations(ev)

  expect(message).toContain('Anton')
  expect(registration).toMatchObject({ first_name: 'Anton', email: 'anton@example.invalid', status: 'registered' })
  expect(registration.confirmation_sent_at).toBeTruthy()
  expect(findEvent(ev)).toMatchObject({ seats_taken: 1, available_spots: 1, slug: 'maennerkreis-2099-01-01' })
  expect(sent.map((m) => m.to)).toEqual(['anton@example.invalid', 'admin@example.invalid'])
  expect(sent[0].html).toContain('/anmeldung/absagen?token=')
  expect(sent[0].text).toContain('Männerkreis: Donnerstag, 1. Januar 2099, 19:00–21:30 Uhr')
  expect(sent[1].subject).toBe('Neue Anmeldung: Männerkreis')
  expect(sent[1].text).toContain(`/admin/termine/${ev}`)
})

test('the same address twice, a full evening, a past or hidden one are refused', async () => {
  await signUp('Anton')
  await expect(signUp('Anton')).rejects.toThrow('bereits')
  await signUp('Bert')
  await expect(signUp('Carl')).rejects.toThrow('alle Plätze vergeben')
  // A refused sign-up leaves nobody behind.
  expect(listParticipants().map((p) => p.first_name)).toEqual(['Anton', 'Bert'])

  await expect(signUp('Dora', createEvent(evening('2020-01-01')))).rejects.toThrow('Termin ist vorbei')
  await expect(signUp('Emil', createEvent(evening('2099-02-01', { is_published: false })))).rejects.toThrow('Termin konnte ich nicht finden')
})

test('a mail that fails never fails the sign-up', async () => {
  useMailTransport(async () => {
    throw new Error('smtp down')
  })

  expect(await signUp('Anton')).toContain('Anton')
  expect(listRegistrations(ev)[0].confirmation_sent_at).toBeNull()
})

test('the cancel link frees the seat once, and the same man can come back', async () => {
  await signUp('Anton')
  await signUp('Bert')
  const anton = listRegistrations(ev).find((r) => r.first_name === 'Anton')!
  const token = new URL(await cancelUrlFor(anton.id, '2099-01-01')).searchParams.get('token')!

  expect(await cancelByLink(token)).toBe('cancelled')
  expect(await cancelByLink(token)).toBe('already')
  expect(await cancelByLink('forged.token')).toBe('invalid')
  expect(await signUp('Carl')).toContain('Carl')
  await expect(signUp('Anton')).rejects.toThrow('alle Plätze vergeben')

  cancelRegistration(listRegistrations(ev).find((r) => r.first_name === 'Carl')!.id)
  await signUp('Anton')
  // One row per person and evening: the cancelled registration was taken up again.
  expect(listRegistrations(ev).filter((r) => r.first_name === 'Anton')).toHaveLength(1)
})

test('the host seats someone on a full evening, cancels, restores and writes to everyone', async () => {
  const event = () => findEvent(ev)!

  await signUp('Anton')
  await signUp('Bert')
  expect(await seatByHand(event(), typed({ first_name: 'Carl', email: ' Carl@Example.invalid ' })!, true)).toBe('seated')
  expect(await seatByHand(event(), typed({ first_name: 'Carl', email: 'carl@example.invalid' })!, false)).toBe('duplicate')
  expect(typed({ first_name: '', email: 'nobody' })).toBeNull()
  expect(event().seats_taken).toBe(3)
  expect(sent.at(-1)).toMatchObject({ to: 'carl@example.invalid', subject: 'Anmeldebestätigung: Männerkreis' })

  const bert = listRegistrations(ev).find((r) => r.first_name === 'Bert')!

  cancelRegistration(bert.id)
  noteRegistration(bert.id, 'ruft noch an')
  expect(listRegistrations(ev).find((r) => r.id === bert.id)).toMatchObject({ status: 'cancelled', note: 'ruft noch an' })

  sent = []
  expect(await sendEventMessage(event(), 'Anderer Raum', 'Wir sind heute im ersten Stock.\n\n- Klingel links')).toEqual({ sent: 2, failed: 0 })
  expect(sent.map((m) => m.to).toSorted()).toEqual(['anton@example.invalid', 'carl@example.invalid'])
  expect(sent[0].html).toContain('<li style="margin:0 0 6px;">Klingel links</li>')
  expect(sent[0].html).toContain('/anmeldung/absagen?token=')
  expect(listMessages(ev)).toMatchObject([{ subject: 'Anderer Raum', recipients: 2, failed: 0 }])

  restoreRegistration(bert.id)
  expect(listRegistrations(ev).find((r) => r.id === bert.id)).toMatchObject({ status: 'registered', cancelled_at: null })
  setEventPublished(ev, false)
  expect(event().is_published).toBe(false)
  deleteRegistration(bert.id)
  expect(listParticipants().map((p) => p.first_name)).toEqual(['Anton', 'Carl'])
})

test('reminders go out once, in the window, to seats that are not cancelled', async () => {
  // Far in the future, so sign-up never finds the evening past; the clock is passed in below.
  const soon = createEvent(evening('2099-11-25'))

  await signUp('Anton', soon)
  await signUp('Bert', soon)
  cancelRegistration(listRegistrations(soon).find((r) => r.first_name === 'Bert')!.id)
  sent = []

  // 19:00 in Berlin the evening before: "morgen".
  const before = new Date('2099-11-24T18:00:00.000Z')

  expect(await sendDueReminders(before)).toBe(1)
  expect(sent[0].subject).toBe('Erinnerung für morgen: Männerkreis')
  expect(await sendDueReminders(before)).toBe(0)
  // 03:00 at night: nothing.
  expect(await sendDueReminders(new Date('2099-11-25T02:00:00.000Z'))).toBe(0)
})

test('registrations of an evening past the retention are deleted, and people with them', async () => {
  const old = createEvent(evening('2026-09-01'))
  const person = (first: string) => ({ firstName: first, lastName: 'Teil', email: `${first.toLowerCase()}@example.invalid`, phone: '0170' })

  await seatByHand(findEvent(old)!, person('Alt'), false)
  await seatByHand(findEvent(old)!, person('Treu'), false)
  await seatByHand(findEvent(ev)!, person('Treu'), false)

  expect(deleteOldRegistrations(new Date('2026-11-24T12:00:00.000Z'), 30)).toBe(2)
  expect(listRegistrations(old)).toHaveLength(0)
  // Whoever is on another list stays; the event itself stays too.
  expect(listParticipants().map((p) => p.first_name)).toEqual(['Treu'])
  expect(findEvent(old)).not.toBeNull()

  deleteEvent(ev)
  expect(listParticipants()).toHaveLength(0)
})

test('the event form checks what was typed', () => {
  const typedEvent = { title: 'Kreis', event_date: '2099-05-07', start_time: '19:00', end_time: null, max_participants: 8, coordinates: '48,8817; 12,5731' }
  const good = eventFields.safeParse(typedEvent)

  expect(good.success).toBe(true)
  expect(toEventInput(good.data!)).toMatchObject({
    title: 'Kreis',
    latitude: 48.8817,
    longitude: 12.5731,
    is_published: false,
    max_participants: 8,
    end_time: '',
  })

  const bad = eventFields.safeParse({ ...typedEvent, title: '', event_date: '2099-02-30', start_time: '25:00', max_participants: 0, coordinates: 'hier' })

  expect(bad.success).toBe(false)
  expect(bad.error!.issues.map((issue) => issue.path.join('.')).toSorted()).toEqual(['coordinates', 'event_date', 'max_participants', 'start_time', 'title'])

  // A stored evening, shown in the form and sent again, is the same evening.
  const stored = findEvent(createEvent(toEventInput(good.data!)))!
  const shown = eventFormValues(stored)
  const again = eventFields.parse({ ...shown, max_participants: Number(shown.max_participants), is_published: !!shown.is_published })

  expect(toEventInput(again)).toEqual(toEventInput(good.data!))
})

test('a new evening is suggested from the latest one, on its weekday, as a draft', () => {
  // The latest evening is Thursday 2099-01-01: the suggestion is the Thursday two weeks on.
  expect(suggestEvent(null, '2098-12-01')).toMatchObject({ event_date: '2099-01-15', start_time: '19:00', location: 'Gemeindehaus', is_published: '' })

  deleteEvent(ev)
  const past = findEvent(createEvent(evening('2026-11-12')))!

  // Never in the past: counted from today when the latest evening is over.
  expect(suggestEvent(past, '2026-12-05').event_date).toBe('2026-12-17')
  deleteEvent(past.id)
  expect(suggestEvent(null)).toMatchObject({ title: 'Männerkreis', event_date: '' })
})

test('plain text becomes paragraphs and lists, escaped', () => {
  expect(textToHtml('Ein <b>Abend</b>.\nZweite Zeile.\n\n- Ankommen\n- Runde\n\n')).toBe(
    '<p>Ein &lt;b&gt;Abend&lt;/b&gt;.<br>Zweite Zeile.</p><ul><li>Ankommen</li><li>Runde</li></ul>',
  )
  expect(textToHtml('')).toBe('')
})

test('phone numbers become call and WhatsApp links', () => {
  expect(phoneLinks('0170 / 123 45-67')).toEqual({ tel: 'tel:+491701234567', whatsapp: 'https://wa.me/491701234567' })
  expect(phoneLinks('+43 660 1234567')?.tel).toBe('tel:+436601234567')
  expect(phoneLinks('0049 170 1234567')?.tel).toBe('tel:+491701234567')
  expect(phoneLinks('')).toBeNull()
})
