/**
 * People (`actions.participant.*`), for the host.
 *
 * Writes: participantStore (update; remove takes every registration of the person
 * along). Reads: participantStore.
 */
import { ActionError, defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import { id } from '@lib/server/forms/fields'
import { personFields, toPerson } from '@lib/server/forms/participants'
import { participantStore } from '@lib/server/stores'

import { gone, host } from './guards'

export const participant = {
  /** Refused when the address belongs to someone else. */
  update: defineAction({
    accept: 'form',
    input: personFields.extend({ id }),
    handler: host(({ id: personId, ...fields }) => {
      if (!participantStore.byId(personId)) throw gone('Diese Person')

      if (!participantStore.update(personId, toPerson(fields))) {
        throw new ActionError({ code: 'CONFLICT', message: 'Diese E-Mail-Adresse gehört schon zu einer anderen Person.' })
      }

      return { to: `/admin/teilnehmer/${personId}`, ok: 'saved' }
    }),
  }),

  /** Every detail and every registration of the person, also for coming evenings; nobody is told. */
  remove: defineAction({
    accept: 'form',
    input: z.object({ id }),
    handler: host(({ id: personId }) => {
      participantStore.remove(personId)

      return { to: '/admin/teilnehmer', ok: 'deleted' }
    }),
  }),
}
