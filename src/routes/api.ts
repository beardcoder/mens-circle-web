/**
 * The visitors' writes under /api: each a public form sent by fetch (lib/form.ts) and
 * answered with JSON. The handlers, with their schemas and rate limits, live in
 * src/actions; a refusal or a failure is answered by `answerWrite`.
 */
import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'

import { answerWrite } from '../actions/guards'
import { newsletter } from '../actions/newsletter'
import { registration } from '../actions/registrations'
import { testimonial } from '../actions/testimonials'

export default new Hono<AppEnv>()
  .post('/anmeldung', registration.register)
  .post('/absage', registration.cancelByLink)
  .post('/newsletter', newsletter.subscribe)
  .post('/stimme', testimonial.submit)
  .onError(answerWrite)
