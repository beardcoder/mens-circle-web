/** People (`actions.participant.*`), for the host. */
import { ActionError, defineAction } from 'astro:actions'
import { z } from 'astro/zod'

import { deleteParticipant } from '@features/participants/server/delete-participant'
import { findParticipant } from '@features/participants/server/queries'
import { updateParticipant } from '@features/participants/server/update-participant'
import { personFields, toPerson } from '@features/participants/validation'
import { id } from '@lib/fields'

import { gone, host } from './guards'

export const participant = {
  /** Refused when the address belongs to someone else. */
  update: defineAction({
    accept: 'form',
    input: personFields.extend({ id }),
    handler: host(({ id: personId, ...fields }) => {
      if (!findParticipant(personId)) throw gone('Diese Person')

      if (!updateParticipant(personId, toPerson(fields))) {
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
      deleteParticipant(personId)

      return { to: '/admin/teilnehmer', ok: 'deleted' }
    }),
  }),
}
