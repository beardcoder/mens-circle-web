/**
 * Every write, by type, named `<type>.<name>`. An action validates in its schema
 * (`features/<type>/validation.ts`), calls the feature's function and answers;
 * `guards.ts` says who may call what (visitor: the public forms; host: the back
 * office). A page lists the actions its forms post (`page({ actions })`); a form names
 * one with `formAction()` (`?_action=<type>.<name>`).
 *
 * | type           | visitor                | host                                       |
 * | -------------- | ---------------------- | ------------------------------------------ |
 * | `event`        |                        | create, update, publish, unpublish, remove |
 * | `registration` | register, cancelByLink | add, cancel, restore, note, resend, remove |
 * | `participant`  |                        | update, remove                             |
 * | `testimonial`  | submit                 | create, update, publish, unpublish, remove |
 * | `message`      |                        | send                                       |
 * | `newsletter`   | subscribe              |                                            |
 * | `session`      |                        | signIn, signOut                            |
 */
import type { Action } from '../http/app'
import { event } from './events'
import { message } from './messages'
import { newsletter } from './newsletter'
import { participant } from './participants'
import { registration } from './registrations'
import { session } from './session'
import { testimonial } from './testimonials'

const groups = { event, registration, participant, testimonial, message, newsletter, session }

type Groups = typeof groups

export type ActionName = { [T in keyof Groups]: `${T}.${keyof Groups[T] & string}` }[keyof Groups]

/** The action a form names (`<type>.<name>`), if there is one. */
export const actionNamed = (name: string): Action | undefined => {
  const [type, action] = name.split('.')
  const group = Object.hasOwn(groups, type) ? (groups[type as keyof Groups] as Record<string, Action>) : undefined

  return group && Object.hasOwn(group, action) ? group[action] : undefined
}
