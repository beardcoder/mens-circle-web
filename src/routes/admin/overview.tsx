/** `/admin`: the next evening with its list, what comes after it, and what waits for the host. */
import { count, eq } from 'drizzle-orm'

import { eventView } from '@lib/event'
import { todayBerlin } from '@lib/time'
import { button, cx, link } from '@lib/ui'
import { backOfficeNote } from '@server/back-office'
import { cancelLinksConfigured, mailConfigured } from '@server/config'
import { db } from '@server/db/client'
import { listEvents, listSeatedRegistrations } from '@server/db/queries'
import { testimonials } from '@server/db/schema'

import EventRow from '@components/admin/EventRow'
import EventSummary from '@components/shared/EventSummary'
import AdminLayout from '@layouts/AdminLayout'

import { page } from '../../http/route'

/** Voices waiting for the host. */
const countWaitingTestimonials = (): number => db().select({ n: count() }).from(testimonials).where(eq(testimonials.is_published, false)).get()?.n ?? 0

export default page({
  actions: ['session.signOut'],

  view(ctx) {
    const upcoming = listEvents({ from: todayBerlin() })
    const next = upcoming.find((event) => event.is_published) ?? null
    const seated = next ? listSeatedRegistrations(next.id) : []
    const others = upcoming.filter((event) => event !== next)
    const waiting = countWaitingTestimonials()
    /** What stands in the way of the mails, said once at the top. */
    const warnings = [
      !mailConfigured() && 'listmonk ist für die Mails nicht eingerichtet (LISTMONK_TX_TEMPLATE_ID): Bestätigungen und Erinnerungen werden nicht verschickt.',
      !cancelLinksConfigured() && 'CANCEL_LINK_SECRET fehlt: Die Mails enthalten keinen Absagelink.',
    ].filter((warning) => warning !== false)

    return (
      <AdminLayout title="Übersicht" current="uebersicht" note={backOfficeNote(ctx)}>
        {warnings.map((warning) => (
          <p class="mb-4 border-l-6 border-danger bg-ground-alt px-4 py-3 text-base font-bold text-danger">{warning}</p>
        ))}

        <div class="grid gap-group lg:grid-cols-12 lg:gap-x-grid">
          <section aria-labelledby="next-title" class="min-w-0 lg:col-span-7">
            <h1 id="next-title" class="sr-only">
              Nächster Abend
            </h1>
            {next ? (
              <>
                <EventSummary view={eventView(next, 'Nächster Abend', false)} showAction={false} />
                <h2 class="mt-8 border-t-2 border-line-bold pt-4 font-sans text-base font-bold text-fg-muted">Angemeldet</h2>
                {seated.length > 0 ? (
                  <ul role="list" class="mt-2">
                    {seated.map((registration) => (
                      <li safe class="border-b border-line-strong py-2.5 text-md font-bold text-fg">
                        {registration.first_name} {registration.last_name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p class="mt-2 text-md text-fg-soft">Noch niemand.</p>
                )}
                <div class="mt-6 flex flex-wrap gap-3">
                  <a href={`/admin/termine/${next.id}`} class={cx(button(), 'max-sm:w-full')}>
                    Teilnehmer und Nachrichten
                  </a>
                  <a href={`/event/${next.slug}`} class={cx(button({ variant: 'secondary' }), 'max-sm:w-full')}>
                    Öffentliche Seite
                  </a>
                </div>
              </>
            ) : (
              <>
                <p class="font-display text-sub font-extrabold text-fg">Kein Abend geplant</p>
                <p class="mt-3 max-w-measure text-md text-fg-soft">Auf der Website steht „in Planung“, bis ein Termin öffentlich ist.</p>
              </>
            )}
          </section>

          <section aria-labelledby="more-title" class="min-w-0 lg:col-span-5">
            <a href="/admin/termine/neu" class={cx(button({ variant: next ? 'secondary' : 'primary' }), 'w-full')}>
              Neuen Termin anlegen
            </a>
            <h2 id="more-title" class="mt-8 font-sans text-base font-bold text-fg-muted">
              Danach
            </h2>
            {others.length > 0 ? (
              <ul role="list" class="mt-2 border-t-2 border-line-bold">
                {others.map((event) => (
                  <EventRow event={event} />
                ))}
              </ul>
            ) : (
              <p class="mt-2 border-t-2 border-line-bold pt-4 text-md text-fg-soft">Kein weiterer Termin angelegt.</p>
            )}
            {waiting > 0 && (
              <p class="mt-8 text-md text-fg">
                <a class={link} href="/admin/stimmen">
                  {waiting === 1 ? 'Eine Stimme wartet' : `${waiting} Stimmen warten`} auf deine Freigabe.
                </a>
              </p>
            )}
          </section>
        </div>
      </AdminLayout>
    )
  },
})
