import { beforeEach, expect, test } from 'bun:test'
import { asc, desc } from 'drizzle-orm'

import { event, eventFields, eventFormValues, toEventInput } from '../src/actions/events'
import { message } from '../src/actions/messages'
import { participant } from '../src/actions/participants'
import { registration } from '../src/actions/registrations'
import type { Handler, RequestContext } from '../src/http/route'
import { phoneLinks } from '../src/lib/format'
import { textToHtml } from '../src/lib/text'
import { suggestEvent } from '../src/routes/admin/event-new'
import { signIn } from '../src/server/auth'
import { cancelUrlFor } from '../src/server/cancel-link'
import { config } from '../src/server/config'
import { db, openDatabase, useDatabase } from '../src/server/db/client'
import { findEvent, listRegistrations } from '../src/server/db/queries'
import { eventMessages, participants } from '../src/server/db/schema'
import { type Message, useMailTransport } from '../src/server/mailer'
import { deleteOldRegistrations, sendDueReminders } from '../src/server/scheduler'

// The whole logic through the actions the forms post, against an in-memory database
// and a mail transport that only collects.

config.CANCEL_LINK_SECRET = 'registration-test-secret-of-32-characters'
config.MAIL_ADMIN_ADDRESS = 'admin@example.invalid'
config.ADMIN_PASSWORD = 'registration-test-password'

let sent: Message[]
let hostCookie: string
let visitors = 0

const handlers = { event, registration, participant, message } as const

type Groups = typeof handlers

type HandlerName = { [T in keyof Groups]: `${T}.${keyof Groups[T] & string}` }[keyof Groups]

/**
 * A form posted to the write's handler from `path`: where the browser goes next, or the
 * message; a refusal throws its message. Every visitor comes from an address of his own,
 * so the rate limits stay out of the way.
 */
const post = async (name: HandlerName, fields: Record<string, string>, path: string, cookie: string): Promise<string> => {
  const [type, write] = name.split('.') as [keyof Groups, string]
  const handler = (handlers[type] as Record<string, Handler>)[write]
  const ctx: RequestContext = {
    request: new Request(`http://localhost${path}`, { method: 'POST', body: new URLSearchParams(fields) }),
    url: new URL(`http://localhost${path}`),
    params: {},
    cookies: new Bun.CookieMap(cookie),
    clientAddress: `10.0.${Math.floor(visitors / 250)}.${visitors++ % 250}`,
    site: new URL('http://localhost'),
    status: 200,
    headers: new Headers(),
    publicCache: false,
  }
  const response = await handler(ctx)
  const answer = (await response.json()) as { to?: string; message?: string; error?: string }

  if (!response.ok) throw new Error(answer.error)

  return answer.to ?? answer.message ?? ''
}

/** A public form: the message the visitor reads. */
const visit = (name: HandlerName, fields: Record<string, string>) => post(name, fields, '/api/anmeldung', '')

/** A back-office form, signed in: where the browser goes next. */
const act = (name: HandlerName, fields: Record<string, string>) => post(name, fields, '/admin/api', hostCookie)

/** A published evening from 19:00 to 21:30 with two seats; its id. */
const newEvening = async (day: string, fields: Record<string, string> = {}): Promise<string> => {
  const to = await act('event.create', {
    title: 'Männerkreis',
    event_date: day,
    start_time: '19:00',
    end_time: '21:30',
    location: 'Gemeindehaus',
    city: 'Straubing',
    max_participants: '2',
    is_published: 'true',
    ...fields,
  })

  return new URL(to, 'http://localhost').pathname.split('/').at(-1)!
}

let ev: string

const signUp = (first: string, eventId = ev) =>
  visit('registration.register', { event_id: eventId, first_name: first, last_name: 'Test', email: `${first}@Example.invalid`, privacy: 'on' })

/** Everyone stored, by first name. */
const people = () =>
  db()
    .select({ first: participants.first_name })
    .from(participants)
    .orderBy(asc(participants.first_name))
    .all()
    .map((p) => p.first)

const registrationOf = (first: string, eventId = ev) => listRegistrations(eventId).find((r) => r.first_name === first)!

beforeEach(async () => {
  useDatabase(openDatabase(':memory:'))
  sent = []
  useMailTransport(async (message) => void sent.push(message))

  const jar = new Bun.CookieMap()

  signIn(jar, false)
  hostCookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
  ev = await newEvening('2099-01-01')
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
  expect(people()).toEqual(['Anton', 'Bert'])

  await expect(signUp('Dora', await newEvening('2020-01-01'))).rejects.toThrow('Termin ist vorbei')
  await expect(signUp('Emil', await newEvening('2099-02-01', { is_published: 'false' }))).rejects.toThrow('Termin konnte ich nicht finden')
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
  const token = new URL(await cancelUrlFor(registrationOf('Anton').id, '2099-01-01')).searchParams.get('token')!
  const cancel = (value: string) => visit('registration.cancelByLink', { token: value })

  const page = `/anmeldung/absagen?token=${encodeURIComponent(token)}`

  expect(await cancel(token)).toBe(`${page}&abgesagt`)
  expect(await cancel(token)).toBe(page)
  expect(await cancel('forged.token')).toBe('/anmeldung/absagen?token=forged.token')
  expect(await signUp('Carl')).toContain('Carl')
  await expect(signUp('Anton')).rejects.toThrow('alle Plätze vergeben')

  await act('registration.cancel', { id: registrationOf('Carl').id })
  await signUp('Anton')
  // One row per person and evening: the cancelled registration was taken up again.
  expect(listRegistrations(ev).filter((r) => r.first_name === 'Anton')).toHaveLength(1)
})

test('the host seats someone on a full evening, cancels, restores and writes to everyone', async () => {
  const event = () => findEvent(ev)!

  await signUp('Anton')
  await signUp('Bert')
  expect(await act('registration.add', { event: ev, first_name: 'Carl', email: ' Carl@Example.invalid ', notify: 'on' })).toContain('ok=seated')
  await expect(act('registration.add', { event: ev, first_name: 'Carl', email: 'carl@example.invalid' })).rejects.toThrow('schon angemeldet')
  await expect(act('registration.add', { event: ev, first_name: '', email: 'nobody' })).rejects.toThrow('markierten Angaben')
  expect(event().seats_taken).toBe(3)
  expect(sent.at(-1)).toMatchObject({ to: 'carl@example.invalid', subject: 'Anmeldebestätigung: Männerkreis' })

  const bert = registrationOf('Bert')

  await act('registration.cancel', { id: bert.id })
  await act('registration.note', { id: bert.id, note: 'ruft noch an' })
  expect(listRegistrations(ev).find((r) => r.id === bert.id)).toMatchObject({ status: 'cancelled', note: 'ruft noch an' })

  sent = []
  expect(await act('message.send', { event: ev, subject: 'Anderer Raum', body: 'Wir sind heute im ersten Stock.\n\n- Klingel links' })).toContain('ok=sent-2')
  expect(sent.map((m) => m.to).toSorted()).toEqual(['anton@example.invalid', 'carl@example.invalid'])
  expect(sent[0].html).toContain('<li style="margin:0 0 6px;">Klingel links</li>')
  expect(sent[0].html).toContain('/anmeldung/absagen?token=')
  expect(db().select().from(eventMessages).orderBy(desc(eventMessages.sent_at)).all()).toMatchObject([{ subject: 'Anderer Raum', recipients: 2, failed: 0 }])

  await act('registration.restore', { id: bert.id })
  expect(listRegistrations(ev).find((r) => r.id === bert.id)).toMatchObject({ status: 'registered', cancelled_at: null })
  await act('event.unpublish', { id: ev })
  expect(event().is_published).toBe(false)
  await act('registration.remove', { id: bert.id })
  expect(people()).toEqual(['Anton', 'Carl'])
})

test('reminders go out once, in the window, to seats that are not cancelled', async () => {
  // Far in the future, so sign-up never finds the evening past; the clock is passed in below.
  const soon = await newEvening('2099-11-25')

  await signUp('Anton', soon)
  await signUp('Bert', soon)
  await act('registration.cancel', { id: registrationOf('Bert', soon).id })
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
  const old = await newEvening('2026-09-01')
  const seat = (eventId: string, first: string) =>
    act('registration.add', { event: eventId, first_name: first, last_name: 'Teil', email: `${first.toLowerCase()}@example.invalid`, phone: '0170' })

  await seat(old, 'Alt')
  await seat(old, 'Treu')
  await seat(ev, 'Treu')

  expect(deleteOldRegistrations(new Date('2026-11-24T12:00:00.000Z'), 30)).toBe(2)
  expect(listRegistrations(old)).toHaveLength(0)
  // Whoever is on another list stays; the event itself stays too.
  expect(people()).toEqual(['Treu'])
  expect(findEvent(old)).not.toBeNull()

  await act('event.remove', { id: ev })
  expect(people()).toHaveLength(0)
})

test('the event form checks what was typed', async () => {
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
  const stored = findEvent(
    await newEvening('2099-05-07', {
      title: 'Kreis',
      end_time: '',
      location: '',
      city: '',
      max_participants: '8',
      coordinates: '48,8817; 12,5731',
      is_published: 'false',
    }),
  )!
  const shown = eventFormValues(stored)
  const again = eventFields.parse({ ...shown, max_participants: Number(shown.max_participants), is_published: !!shown.is_published })

  expect(toEventInput(again)).toEqual(toEventInput(good.data!))
})

test('a new evening is suggested from the latest one, on its weekday, as a draft', async () => {
  // The latest evening is Thursday 2099-01-01: the suggestion is the Thursday two weeks on.
  expect(suggestEvent(null, '2098-12-01')).toMatchObject({ event_date: '2099-01-15', start_time: '19:00', location: 'Gemeindehaus', is_published: '' })

  await act('event.remove', { id: ev })
  const past = findEvent(await newEvening('2026-11-12'))!

  // Never in the past: counted from today when the latest evening is over.
  expect(suggestEvent(past, '2026-12-05').event_date).toBe('2026-12-17')
  await act('event.remove', { id: past.id })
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
