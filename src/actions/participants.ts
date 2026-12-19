/** People (`participant.*`), for the host. */
import { deleteParticipant, findParticipant, updateParticipant } from '@features/participants/server'
import { personFields, toPerson } from '@features/participants/validation'
import { id } from '@lib/fields'
import { Refusal } from '@server/refusal'

import { byId, gone, host } from './guards'

export const participant = {
  /** Refused when the address belongs to someone else. */
  update: host(personFields.extend({ id }), ({ id: personId, ...fields }) => {
    if (!findParticipant(personId)) throw gone('Diese Person')

    if (!updateParticipant(personId, toPerson(fields))) throw new Refusal('Diese E-Mail-Adresse gehört schon zu einer anderen Person.', 409)

    return { to: `/admin/teilnehmer/${personId}`, ok: 'saved' }
  }),

  /** Every detail and every registration of the person, also for coming evenings; nobody is told. */
  remove: byId((personId) => {
    deleteParticipant(personId)

    return { to: '/admin/teilnehmer', ok: 'deleted' }
  }),
}
