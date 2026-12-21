/**
 * The host's writes under /admin/api (behind the back office's basic auth): each a form
 * sent by fetch (lib/form.ts) that names its row (`id`) in the body and is answered
 * with the next page and its note (`{ to }`). The handlers live in src/actions.
 */
import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'

import { event } from '../../actions/events'
import { answerWrite } from '../../actions/guards'
import { message } from '../../actions/messages'
import { participant } from '../../actions/participants'
import { registration } from '../../actions/registrations'
import { testimonial } from '../../actions/testimonials'

export default new Hono<AppEnv>()
  .post('/termin/anlegen', event.create)
  .post('/termin/speichern', event.update)
  .post('/termin/veroeffentlichen', event.publish)
  .post('/termin/zurueckziehen', event.unpublish)
  .post('/termin/loeschen', event.remove)
  .post('/termin/nachricht', message.send)
  .post('/anmeldung/anlegen', registration.add)
  .post('/anmeldung/absagen', registration.cancel)
  .post('/anmeldung/wiederherstellen', registration.restore)
  .post('/anmeldung/notiz', registration.note)
  .post('/anmeldung/bestaetigung', registration.resend)
  .post('/anmeldung/loeschen', registration.remove)
  .post('/teilnehmer/speichern', participant.update)
  .post('/teilnehmer/loeschen', participant.remove)
  .post('/stimme/anlegen', testimonial.create)
  .post('/stimme/speichern', testimonial.update)
  .post('/stimme/veroeffentlichen', testimonial.publish)
  .post('/stimme/zurueckziehen', testimonial.unpublish)
  .post('/stimme/loeschen', testimonial.remove)
  .onError(answerWrite)
