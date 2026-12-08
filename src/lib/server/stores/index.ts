/**
 * The stores: one per table the site works with, each an object of the queries that
 * belong to it (`eventStore.byId`, `registrationStore.takeSeat`), like the
 * repositories of an MVC application. Every query lives here; pages, actions and the
 * server lib call a store and never build a query themselves. Synchronous (drizzle
 * on `bun:sqlite`); rows soft-deleted by the first back office (`deleted`) stay unseen.
 */
export type { EventMessageRecord, ParticipantRecord, Person, RegistrationRecord, TestimonialRecord } from '../../shared/records'
export { type EventFilter, type EventInput, eventStore } from './events'
export { messageStore } from './messages'
export { metaStore } from './meta'
export { participantStore } from './participants'
export { registrationStore, type SeatResult } from './registrations'
export { sessionStore } from './sessions'
export { testimonialStore, type VoiceInput } from './testimonials'
