/** `/admin/stimmen`: the voices waiting for release and the published ones; edit, delete, or type one in. */
import { asc, desc } from 'drizzle-orm'
import { Hono } from 'hono'

import type { AppEnv } from '@lib/page'
import { formatInstant } from '@lib/time'
import { button } from '@lib/ui'
import { backOfficeNote } from '@server/back-office'
import { db } from '@server/db/client'
import { testimonials } from '@server/db/schema'

import Action from '@components/admin/Action'
import VoiceForm, { NewVoiceForm } from '@components/admin/VoiceForm'

/** Every voice: the waiting ones first, then newest first. */
const listTestimonials = () => db().select().from(testimonials).orderBy(asc(testimonials.is_published), desc(testimonials.created_at)).all()

type Voice = ReturnType<typeof listTestimonials>[number]

/** One voice: the text, who and when, release or withdraw, and behind `<details>` its edit and delete (VoiceForm). */
function VoiceRow({ voice }: { voice: Voice }) {
  return (
    <li class="grid gap-3 border-b border-line-strong py-5">
      <blockquote class="max-w-measure text-md whitespace-pre-line text-fg">{voice.quote}</blockquote>
      <p class="text-sm text-fg-muted">
        {[voice.author_name || 'Ohne Namen', voice.role, `eingegangen ${formatInstant(voice.created_at)}`].filter(Boolean).join(' · ')}
      </p>
      <div class="flex flex-wrap items-start gap-x-5 gap-y-2">
        <Action
          action={voice.is_published ? '/admin/api/stimme/zurueckziehen' : '/admin/api/stimme/veroeffentlichen'}
          name={voice.is_published ? 'voice-unpublish' : 'voice-publish'}
          record={voice.id}
          label={voice.is_published ? 'Zurückziehen' : 'Freigeben'}
          look={button({ variant: voice.is_published ? 'secondary' : 'primary', size: 'sm' })}
        />
        <details class="min-w-0 flex-1 basis-64">
          <summary class="flex min-h-11 items-center text-base font-bold text-link underline decoration-2 underline-offset-[0.2em]">
            Bearbeiten oder löschen
          </summary>
          <VoiceForm voice={{ id: voice.id, quote: voice.quote, name: voice.author_name, role: voice.role }} />
        </details>
      </div>
    </li>
  )
}

export default new Hono<AppEnv>().get('/', (c) => {
  const voices = listTestimonials()
  const waiting = voices.filter((voice) => !voice.is_published)
  const published = voices.filter((voice) => voice.is_published)
  const groups = [
    { title: `Warten auf Freigabe (${waiting.length})`, voices: waiting, empty: 'Nichts wartet.' },
    { title: `Auf der Website (${published.length})`, voices: published, empty: 'Noch keine Stimme ist öffentlich.' },
  ]

  return c.render(
    <>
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
        <NewVoiceForm />
      </details>
    </>,
    { title: 'Stimmen', current: 'stimmen', note: backOfficeNote(c) },
  )
})
