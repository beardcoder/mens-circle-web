/**
 * The host's writes under /admin/api (behind the back office's basic auth): each a form
 * sent by fetch (components/shared/Form.tsx), read by Hono's validator (the schemas beside the writes
 * in src/actions; `ref` for a form that only names its row), and answered with the
 * next page and its note (`{ to }`). A refusal or a failure is answered by `answerWrite`.
 */
import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'

import { event, eventChange, eventFields } from '../../actions/events'
import { ref } from '../../actions/fields'
import { answerWrite, form } from '../../actions/guards'
import { message, messageFields } from '../../actions/messages'
import { participant, personChange } from '../../actions/participants'
import { noteFields, registration, seatFields } from '../../actions/registrations'
import { testimonial, voiceChange, voiceFields } from '../../actions/testimonials'

export default new Hono<AppEnv>()
  .post('/termin/anlegen', form(eventFields), (c) => c.json(event.create(c.req.valid('form'))))
  .post('/termin/speichern', form(eventChange), (c) => c.json(event.update(c.req.valid('form'))))
  .post('/termin/veroeffentlichen', form(ref), (c) => c.json(event.publish(c.req.valid('form').id)))
  .post('/termin/zurueckziehen', form(ref), (c) => c.json(event.unpublish(c.req.valid('form').id)))
  .post('/termin/loeschen', form(ref), (c) => c.json(event.remove(c.req.valid('form').id)))
  .post('/termin/nachricht', form(messageFields), async (c) => c.json(await message.send(c.req.valid('form'))))
  .post('/anmeldung/anlegen', form(seatFields), async (c) => c.json(await registration.add(c.req.valid('form'))))
  .post('/anmeldung/absagen', form(ref), (c) => c.json(registration.cancel(c.req.valid('form').id)))
  .post('/anmeldung/wiederherstellen', form(ref), (c) => c.json(registration.restore(c.req.valid('form').id)))
  .post('/anmeldung/notiz', form(noteFields), (c) => c.json(registration.note(c.req.valid('form'))))
  .post('/anmeldung/bestaetigung', form(ref), async (c) => c.json(await registration.resend(c.req.valid('form').id)))
  .post('/anmeldung/loeschen', form(ref), (c) => c.json(registration.remove(c.req.valid('form').id)))
  .post('/teilnehmer/speichern', form(personChange), (c) => c.json(participant.update(c.req.valid('form'))))
  .post('/teilnehmer/loeschen', form(ref), (c) => c.json(participant.remove(c.req.valid('form').id)))
  .post('/stimme/anlegen', form(voiceFields), (c) => c.json(testimonial.create(c.req.valid('form'))))
  .post('/stimme/speichern', form(voiceChange), (c) => c.json(testimonial.update(c.req.valid('form'))))
  .post('/stimme/veroeffentlichen', form(ref), (c) => c.json(testimonial.publish(c.req.valid('form').id)))
  .post('/stimme/zurueckziehen', form(ref), (c) => c.json(testimonial.unpublish(c.req.valid('form').id)))
  .post('/stimme/loeschen', form(ref), (c) => c.json(testimonial.remove(c.req.valid('form').id)))
  .onError(answerWrite)
