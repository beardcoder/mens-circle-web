/** Evenings (`actions.event.*`), all for the host. The rules live in `features/events`. */
import { defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import type { EventRecord } from '@features/events/event'
import { deleteEvent } from '@features/events/server/delete-event'
import { setEventPublished } from '@features/events/server/publish-event'
import { findEvent } from '@features/events/server/queries'
import { createEvent, updateEvent } from '@features/events/server/save-event'
import { eventFields, toEventInput } from '@features/events/validation'
import { id } from '@lib/fields'

import { type Done, gone, host } from './guards'

/** The evening a form names, or a refusal when it is gone. */
export const eventOf = (eventId: string): EventRecord => {
  const found = findEvent(eventId)

  if (!found) throw gone('Diesen Termin')

  return found
}

/** Back to an evening's page with a note. */
export const toEvening = (eventId: string, ok: string): Done => ({ to: `/admin/termine/${eventId}`, ok })

const ref = z.object({ id })

export const event = {
  /** A new evening, a draft unless ticked public; its slug is set here once. */
  create: defineAction({
    accept: 'form',
    input: eventFields,
    handler: host((fields) => toEvening(createEvent(toEventInput(fields)), 'created')),
  }),

  update: defineAction({
    accept: 'form',
    input: eventFields.extend({ id }),
    handler: host(({ id: eventId, ...fields }) => {
      updateEvent(eventOf(eventId).id, toEventInput(fields))

      return toEvening(eventId, 'saved')
    }),
  }),

  publish: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: eventId }) => {
      setEventPublished(eventOf(eventId).id, true)

      return toEvening(eventId, 'published')
    }),
  }),

  unpublish: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: eventId }) => {
      setEventPublished(eventOf(eventId).id, false)

      return toEvening(eventId, 'unpublished')
    }),
  }),

  /** For good, with its list and messages; nobody is told. */
  remove: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: eventId }) => {
      deleteEvent(eventId)

      return { to: '/admin/termine', ok: 'deleted' }
    }),
  }),
}
