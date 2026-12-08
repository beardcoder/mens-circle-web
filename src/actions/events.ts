/**
 * Evenings (`actions.event.*`), all for the host.
 *
 * Writes: eventStore (create, update, setPublished, remove; removing takes the
 * evening's registrations and messages along, and participantStore drops people on
 * no other list). Reads: eventStore.
 */
import { defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import { eventFields, toEventInput } from '@lib/server/forms/events'
import { id } from '@lib/server/forms/fields'
import { eventStore } from '@lib/server/stores'
import type { EventRecord } from '@lib/shared/event-row'

import { type Done, gone, host } from './guards'

/** The evening a form names, or a refusal when it is gone. */
export const eventOf = (eventId: string): EventRecord => {
  const found = eventStore.byId(eventId)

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
    handler: host((fields) => toEvening(eventStore.create(toEventInput(fields)).id, 'created')),
  }),

  update: defineAction({
    accept: 'form',
    input: eventFields.extend({ id }),
    handler: host(({ id: eventId, ...fields }) => {
      eventStore.update(eventOf(eventId).id, toEventInput(fields))

      return toEvening(eventId, 'saved')
    }),
  }),

  publish: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: eventId }) => {
      eventStore.setPublished(eventOf(eventId).id, true)

      return toEvening(eventId, 'published')
    }),
  }),

  unpublish: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: eventId }) => {
      eventStore.setPublished(eventOf(eventId).id, false)

      return toEvening(eventId, 'unpublished')
    }),
  }),

  /** For good, with its list and messages; nobody is told. */
  remove: defineAction({
    accept: 'form',
    input: ref,
    handler: host(({ id: eventId }) => {
      eventStore.remove(eventId)

      return { to: '/admin/termine', ok: 'deleted' }
    }),
  }),
}
