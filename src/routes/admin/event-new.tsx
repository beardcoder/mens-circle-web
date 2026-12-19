/** `/admin/termine/neu`: a new evening, prefilled from the latest one or a copied one (`?von=<id>`); it starts as a draft. */
import { findEvent, suggestEvent } from '@features/events/server'
import { formAction } from '@lib/form-action'
import { backOfficeNote, formState } from '@server/back-office'

import EventForm from '@components/admin/EventForm'
import AdminLayout from '@layouts/AdminLayout'

import { page } from '../../http/route'

export default page({
  actions: ['event.create', 'session.signOut'],

  load(ctx) {
    /** `?von=<id>` copies that evening; without it the latest one is the template. */
    const template = findEvent(ctx.url.searchParams.get('von') ?? '')
    /** Only a refusal renders here after a POST (a created evening redirects to its page). */
    const refused = ctx.form?.action === 'event.create' && !ctx.form.ok
    const { values, errors } = formState(ctx.form, 'event.create', () => suggestEvent(template))

    return {
      note: backOfficeNote(ctx),
      values,
      errors,
      prefilled: !refused && Boolean(values.title),
      copied: template !== null,
    }
  },

  view: ({ note, values, errors, prefilled, copied }) => (
    <AdminLayout title="Neuer Termin" current="termine" back={{ href: '/admin/termine', label: 'Termine' }} note={note}>
      <h1 class="text-sub text-fg">Neuer Termin</h1>
      {prefilled && (
        <p class="mt-3 max-w-measure text-md text-fg-soft">Vorausgefüllt mit den Angaben {copied ? 'des kopierten' : 'des letzten'} Abends. Prüfe den Tag.</p>
      )}
      <div class="mt-8">
        <EventForm action={formAction('event.create')} values={values} errors={errors} submit="Termin anlegen" />
      </div>
    </AdminLayout>
  ),
})
