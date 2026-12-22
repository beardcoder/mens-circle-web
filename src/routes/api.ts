/**
 * The visitors' writes under /api: each a public form sent by fetch (components/shared/Form.tsx) and
 * answered with JSON. Per route: the rate limit, Hono's validator on the form (its
 * schema beside the write in src/actions), then the write. A refusal or a failure is
 * answered by `answerWrite`.
 */
import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'

import { answerWrite, form, limit } from '../actions/guards'
import { newsletter, subscribeFields } from '../actions/newsletter'
import { cancelFields, registration, signUpFields } from '../actions/registrations'
import { submissionFields, testimonial } from '../actions/testimonials'

export default new Hono<AppEnv>()
  .post('/anmeldung', limit('event-register', 5), form(signUpFields), async (c) => c.json(await registration.register(c.req.valid('form'))))
  .post('/absage', limit('cancel', 10), form(cancelFields), async (c) => c.json(await registration.cancelByLink(c.req.valid('form'))))
  .post('/newsletter', limit('newsletter', 5), form(subscribeFields), async (c) => c.json(await newsletter.subscribe(c.req.valid('form'))))
  .post('/stimme', limit('testimonial', 3), form(submissionFields), (c) => c.json(testimonial.submit(c.req.valid('form'))))
  .onError(answerWrite)
