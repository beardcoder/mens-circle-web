/** `/admin/stimmen`: the voices waiting for release and the published ones; edit, delete, or type one in. */
import { asc, desc } from 'drizzle-orm'

import { formAction } from '@lib/form-action'
import { formatInstant } from '@lib/time'
import { button, control, cx } from '@lib/ui'
import { backOfficeNote } from '@server/back-office'
import { db } from '@server/db/client'
import { testimonials } from '@server/db/schema'

import Field from '@components/shared/Field'
import AdminLayout from '@layouts/AdminLayout'

import { page } from '../../http/route'

/** Every voice: the waiting ones first, then newest first. */
const listTestimonials = () => db().select().from(testimonials).orderBy(asc(testimonials.is_published), desc(testimonials.created_at)).all()

type Voice = ReturnType<typeof listTestimonials>[number]

/** One voice: the text, who and when, release or withdraw, and behind `<details>` its edit and delete. */
function VoiceRow({ voice }: { voice: Voice }) {
  return (
    <li class="grid gap-3 border-b border-line-strong py-5">
      <blockquote safe class="max-w-measure text-md whitespace-pre-line text-fg">
        {voice.quote}
      </blockquote>
      <p safe class="text-sm text-fg-muted">
        {[voice.author_name || 'Ohne Namen', voice.role, `eingegangen ${formatInstant(voice.created_at)}`].filter(Boolean).join(' · ')}
      </p>
      <div class="flex flex-wrap items-start gap-x-5 gap-y-2">
        <form method="post" action={formAction(voice.is_published ? 'testimonial.unpublish' : 'testimonial.publish')}>
          <input type="hidden" name="id" value={voice.id} />
          <button type="submit" class={button({ variant: voice.is_published ? 'secondary' : 'primary', size: 'sm' })}>
            {voice.is_published ? 'Zurückziehen' : 'Freigeben'}
          </button>
        </form>
        <details class="min-w-0 flex-1 basis-64">
          <summary class="flex min-h-11 items-center text-base font-bold text-link underline decoration-2 underline-offset-[0.2em]">
            Bearbeiten oder löschen
          </summary>
          <form method="post" action={formAction('testimonial.update')} class="mt-3 grid max-w-form gap-4">
            <input type="hidden" name="id" value={voice.id} />
            <Field for={`quote-${voice.id}`} label="Text">
              <textarea safe id={`quote-${voice.id}`} name="quote" required minlength="10" maxlength="1000" rows="6" class={control('sm', 'multiline')}>
                {voice.quote}
              </textarea>
            </Field>
            <Field for={`name-${voice.id}`} label="Name" optional>
              <input id={`name-${voice.id}`} name="name" type="text" maxlength="100" value={voice.author_name} class={control('sm')} />
            </Field>
            <Field for={`role-${voice.id}`} label="Zusatz" optional hint="Zum Beispiel: seit 2025 dabei.">
              <input id={`role-${voice.id}`} name="role" type="text" maxlength="100" value={voice.role} class={control('sm')} />
            </Field>
            <div class="flex flex-wrap gap-3">
              <button type="submit" class={button({ size: 'sm' })}>
                Speichern
              </button>
              <button type="submit" formaction={formAction('testimonial.remove')} formnovalidate class={button({ variant: 'secondary', size: 'sm' })}>
                Endgültig löschen
              </button>
            </div>
          </form>
        </details>
      </div>
    </li>
  )
}

export default page({
  actions: ['testimonial.create', 'testimonial.update', 'testimonial.publish', 'testimonial.unpublish', 'testimonial.remove', 'session.signOut'],

  view(ctx) {
    const voices = listTestimonials()
    const waiting = voices.filter((voice) => !voice.is_published)
    const published = voices.filter((voice) => voice.is_published)
    const groups = [
      { title: `Warten auf Freigabe (${waiting.length})`, voices: waiting, empty: 'Nichts wartet.' },
      { title: `Auf der Website (${published.length})`, voices: published, empty: 'Noch keine Stimme ist öffentlich.' },
    ]

    return (
      <AdminLayout title="Stimmen" current="stimmen" note={backOfficeNote(ctx)}>
        <h1 class="text-sub text-fg">Stimmen</h1>
        <p class="mt-3 max-w-measure text-base text-fg-muted">
          Was Männer über ihren Abend geschrieben haben. Öffentlich wird ein Text erst mit deiner Freigabe.
        </p>

        {groups.map((group) => (
          <section class="mt-group">
            <h2 class="border-b-2 border-line-bold pb-2 font-display text-xl font-extrabold text-fg">{group.title}</h2>
            {group.voices.length === 0 && <p class="pt-4 text-md text-fg-soft">{group.empty}</p>}
            <ul role="list">
              {group.voices.map((voice) => (
                <VoiceRow voice={voice} />
              ))}
            </ul>
          </section>
        ))}

        <details class="mt-group max-w-form border-t-2 border-line-bold pt-4">
          <summary class="min-h-11 font-display text-xl font-extrabold text-fg">Stimme selbst eintragen</summary>
          <form method="post" action={formAction('testimonial.create')} class="mt-3 grid gap-4">
            <Field for="new-quote" label="Text" hint="Wörtlich, so wie er gesagt oder geschrieben wurde. Wird gleich veröffentlicht.">
              <textarea id="new-quote" name="quote" required minlength="10" maxlength="1000" rows="6" class={control('sm', 'multiline')}></textarea>
            </Field>
            <Field for="new-name" label="Name" optional>
              <input id="new-name" name="name" type="text" maxlength="100" class={control('sm')} />
            </Field>
            <Field for="new-role" label="Zusatz" optional>
              <input id="new-role" name="role" type="text" maxlength="100" class={control('sm')} />
            </Field>
            <button type="submit" class={cx(button({ size: 'sm' }), 'w-fit')}>
              Eintragen
            </button>
          </form>
        </details>
      </AdminLayout>
    )
  },
})
