import { beforeEach, expect, test } from 'bun:test'

import { eventFormValues, readEventForm, suggestEvent } from '../src/lib/server/admin'
import { handleEventPost } from '../src/lib/server/admin-event'
import { cancelUrlFor } from '../src/lib/server/cancel-token'
import { config } from '../src/lib/server/config'
import { openDatabase, useDatabase } from '../src/lib/server/db'
import { type Message, useMailTransport } from '../src/lib/server/mailer'
import { cancelByToken, register } from '../src/lib/server/registration'
import {
  createEvent,
  deleteEvent,
  type EventInput,
  eventById,
  listParticipants,
  messagesOf,
  registrationsOf,
  setRegistrationStatus,
  takeSeat,
} from '../src/lib/server/store'
import { runReminders, runRetention } from '../src/lib/server/tasks'
import { phoneLinks } from '../src/lib/shared/format'
import { textToHtml } from '../src/lib/shared/text'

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

const signUp = (first: string, eventId = ev) => register({ event_id: eventId, first_name: first, last_name: 'Test', email: `${first}@Example.invalid` })

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData()

  for (const [name, value] of Object.entries(fields)) data.set(name, value)

  return data
}

beforeEach(() => {
  useDatabase(openDatabase(':memory:'))
  sent = []
  useMailTransport(async (message) => void sent.push(message))
  ev = createEvent(evening('2099-01-01')).id
})

test('a sign-up takes a seat and mails the participant and the host', async () => {
  const { message } = await signUp('Anton')
  const [registration] = registrationsOf(ev)

  expect(message).toContain('Anton')
  expect(registration).toMatchObject({ first_name: 'Anton', email: 'anton@example.invalid', status: 'registered' })
  expect(registration.confirmation_sent_at).toBeTruthy()
  expect(eventById(ev)).toMatchObject({ seats_taken: 1, available_spots: 1, slug: 'maennerkreis-2099-01-01' })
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

  await expect(signUp('Dora', createEvent(evening('2020-01-01')).id)).rejects.toThrow('Termin ist vorbei')
  await expect(signUp('Emil', createEvent(evening('2099-02-01', { is_published: false })).id)).rejects.toThrow('Termin konnte ich nicht finden')
})

test('a mail that fails never fails the sign-up', async () => {
  useMailTransport(async () => {
    throw new Error('smtp down')
  })

  expect((await signUp('Anton')).message).toContain('Anton')
  expect(registrationsOf(ev)[0].confirmation_sent_at).toBeNull()
})

test('the cancel link frees the seat once, and the same man can come back', async () => {
  await signUp('Anton')
  await signUp('Bert')
  const anton = registrationsOf(ev).find((r) => r.first_name === 'Anton')!
  const token = new URL(await cancelUrlFor(anton.id, '2099-01-01')).searchParams.get('token')!

  expect(await cancelByToken(token)).toBe('cancelled')
  expect(await cancelByToken(token)).toBe('already')
  expect(await cancelByToken('forged.token')).toBe('invalid')
  expect((await signUp('Carl')).message).toContain('Carl')
  await expect(signUp('Anton')).rejects.toThrow('alle Plätze vergeben')

  setRegistrationStatus(registrationsOf(ev).find((r) => r.first_name === 'Carl')!.id, 'cancelled')
  await signUp('Anton')
  // One row per person and evening: the cancelled registration was taken up again.
  expect(registrationsOf(ev).filter((r) => r.first_name === 'Anton')).toHaveLength(1)
})

test('the host seats someone on a full evening, cancels, restores and writes to everyone', async () => {
  const event = () => eventById(ev)!

  await signUp('Anton')
  await signUp('Bert')
  expect(await handleEventPost(event(), form({ intent: 'add', first_name: 'Carl', email: 'carl@example.invalid', notify: '1' }))).toBe('seated')
  expect(await handleEventPost(event(), form({ intent: 'add', first_name: 'Carl', email: 'CARL@example.invalid' }))).toBe('duplicate')
  expect(await handleEventPost(event(), form({ intent: 'add', first_name: '', email: 'nobody' }))).toBe('invalid')
  expect(event().seats_taken).toBe(3)
  expect(sent.at(-1)).toMatchObject({ to: 'carl@example.invalid', subject: 'Anmeldebestätigung: Männerkreis' })

  const bert = registrationsOf(ev).find((r) => r.first_name === 'Bert')!

  expect(await handleEventPost(event(), form({ intent: 'cancel', registration: bert.id }))).toBe('cancelled')
  expect(await handleEventPost(event(), form({ intent: 'note', registration: bert.id, note: 'ruft noch an' }))).toBe('saved')
  expect(registrationsOf(ev).find((r) => r.id === bert.id)).toMatchObject({ status: 'cancelled', note: 'ruft noch an' })

  sent = []
  expect(await handleEventPost(event(), form({ intent: 'message', subject: 'Anderer Raum', body: 'Wir sind heute im ersten Stock.\n\n- Klingel links' }))).toBe(
    'sent-2',
  )
  expect(sent.map((m) => m.to).toSorted()).toEqual(['anton@example.invalid', 'carl@example.invalid'])
  expect(sent[0].html).toContain('<li style="margin:0 0 6px;">Klingel links</li>')
  expect(sent[0].html).toContain('/anmeldung/absagen?token=')
  expect(messagesOf(ev)).toMatchObject([{ subject: 'Anderer Raum', recipients: 2, failed: 0 }])

  expect(await handleEventPost(event(), form({ intent: 'restore', registration: bert.id }))).toBe('restored')
  expect(await handleEventPost(event(), form({ intent: 'unpublish' }))).toBe('unpublished')
  expect(event().is_published).toBe(false)
  // A registration of another evening cannot be touched from this page.
  const other = createEvent(evening('2099-03-01'))

  expect(await handleEventPost(other, form({ intent: 'remove', registration: bert.id }))).toBe('invalid')
  expect(await handleEventPost(event(), form({ intent: 'remove', registration: bert.id }))).toBe('deleted')
  expect(listParticipants().map((p) => p.first_name)).toEqual(['Anton', 'Carl'])
})

test('reminders go out once, in the window, to seats that are not cancelled', async () => {
  // Far in the future, so sign-up never finds the evening past; the clock is passed in below.
  const soon = createEvent(evening('2099-11-25')).id

  await signUp('Anton', soon)
  await signUp('Bert', soon)
  setRegistrationStatus(registrationsOf(soon).find((r) => r.first_name === 'Bert')!.id, 'cancelled')
  sent = []

  // 19:00 in Berlin the evening before: "morgen".
  const before = new Date('2099-11-24T18:00:00.000Z')

  expect(await runReminders(before)).toBe(1)
  expect(sent[0].subject).toBe('Erinnerung für morgen: Männerkreis')
  expect(await runReminders(before)).toBe(0)
  // 03:00 at night: nothing.
  expect(await runReminders(new Date('2099-11-25T02:00:00.000Z'))).toBe(0)
})

test('registrations of an evening past the retention are deleted, and people with them', async () => {
  const old = createEvent(evening('2026-09-01')).id
  const person = (first: string) => ({ firstName: first, lastName: 'Teil', email: `${first.toLowerCase()}@example.invalid`, phone: '0170' })

  takeSeat(old, person('Alt'))
  takeSeat(old, person('Treu'))
  takeSeat(ev, person('Treu'))

  expect(runRetention(new Date('2026-11-24T12:00:00.000Z'), 30)).toBe(2)
  expect(registrationsOf(old)).toHaveLength(0)
  // Whoever is on another list stays; the event itself stays too.
  expect(listParticipants().map((p) => p.first_name)).toEqual(['Treu'])
  expect(eventById(old)).not.toBeNull()

  deleteEvent(ev)
  expect(listParticipants()).toHaveLength(0)
})

test('the event form checks what was typed and keeps it', () => {
  const typed = { title: 'Kreis', event_date: '2099-05-07', start_time: '19:00', end_time: '', max_participants: '8', coordinates: '48,8817; 12,5731' }
  const good = readEventForm(form(typed))

  expect(good.input).toMatchObject({ title: 'Kreis', latitude: 48.8817, longitude: 12.5731, is_published: false, max_participants: 8 })

  const bad = readEventForm(form({ ...typed, title: '', event_date: '2099-02-30', start_time: '25:00', max_participants: '0', coordinates: 'hier' }))

  expect(bad.input).toBeNull()
  expect(Object.keys(bad.errors).toSorted()).toEqual(['coordinates', 'event_date', 'max_participants', 'start_time', 'title'])
  expect(bad.values.coordinates).toBe('hier')

  const stored = createEvent(good.input!)

  expect(readEventForm(form(eventFormValues(stored))).input).toEqual({ ...good.input!, is_published: false })
})

test('a new evening is suggested from the latest one, on its weekday, as a draft', () => {
  // The latest evening is Thursday 2099-01-01: the suggestion is the Thursday two weeks on.
  expect(suggestEvent(null, '2098-12-01')).toMatchObject({ event_date: '2099-01-15', start_time: '19:00', location: 'Gemeindehaus', is_published: '' })

  deleteEvent(ev)
  const past = createEvent(evening('2026-11-12'))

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
