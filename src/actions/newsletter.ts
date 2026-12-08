/**
 * The dates by mail (`actions.newsletter.*`), for the visitor.
 *
 * No store: the list lives in listmonk (double opt-in there).
 */
import { defineAction } from 'astro:actions'

import { subscribeFields } from '@lib/server/forms/newsletter'
import { subscribeToNewsletter } from '@lib/server/listmonk'
import { Refusal } from '@lib/server/refusal'

import { visitor } from './guards'

const SUBSCRIBED = 'Schau in dein Postfach und klicke auf den Bestätigungslink. Dann bekommst du die neuen Termine per E-Mail.'

export const newsletter = {
  subscribe: defineAction({
    accept: 'form',
    input: subscribeFields,
    handler: visitor({
      key: 'newsletter',
      maxPerHour: 5,
      fakeSuccess: () => SUBSCRIBED,
      run: async ({ email }) => {
        const result = await subscribeToNewsletter(email, '')

        if (result.status === 'exists') throw new Refusal('Diese Adresse steht schon im Verteiler.', 409)

        if (!result.ok) throw new Refusal('Ich konnte deine Adresse gerade nicht in den Verteiler aufnehmen. Versuch es später noch einmal.', 502)

        return SUBSCRIBED
      },
    }),
  }),
}
