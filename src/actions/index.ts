/**
 * Every Astro Action, by type, called as `actions.<type>.<name>`. An action is the
 * route of a write: it validates in its schema (`features/<type>/validation.ts`),
 * calls the feature's function and answers; `guards.ts` says who may call what
 * (visitor: the public forms; host: the back office, as forms under /admin).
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
import { event } from './events'
import { message } from './messages'
import { newsletter } from './newsletter'
import { participant } from './participants'
import { registration } from './registrations'
import { session } from './session'
import { testimonial } from './testimonials'

export const server = { event, registration, participant, testimonial, message, newsletter, session }
