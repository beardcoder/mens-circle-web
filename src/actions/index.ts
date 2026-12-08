/**
 * Every Astro Action, by type, called as `actions.<type>.<name>`. The type is the
 * table it writes; each file's header names the stores it reads and writes, and
 * `guards.ts` says who may call what (visitor: the public forms; host: the back
 * office, as forms under /admin).
 *
 * | type           | visitor                | host                                       | writes                                        |
 * | -------------- | ---------------------- | ------------------------------------------ | --------------------------------------------- |
 * | `event`        |                        | create, update, publish, unpublish, remove | `eventStore`                                  |
 * | `registration` | register, cancelByLink | add, cancel, restore, note, resend, remove | `registrationStore` (reads `eventStore`)      |
 * | `participant`  |                        | update, remove                             | `participantStore`                            |
 * | `testimonial`  | submit                 | create, update, publish, unpublish, remove | `testimonialStore`                            |
 * | `message`      |                        | send                                       | `messageStore` (reads event and registration) |
 * | `newsletter`   | subscribe              |                                            | none: listmonk                                |
 * | `session`      |                        | signIn, signOut                            | `sessionStore`                                |
 */
import { event } from './events'
import { message } from './messages'
import { newsletter } from './newsletter'
import { participant } from './participants'
import { registration } from './registrations'
import { session } from './session'
import { testimonial } from './testimonials'

export const server = { event, registration, participant, testimonial, message, newsletter, session }
