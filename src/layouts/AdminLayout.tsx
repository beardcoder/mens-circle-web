import { raw } from 'hono/html'
import type { PropsWithChildren } from 'hono/jsx'

import site from '@data/site.json'
import { assets } from '@lib/assets'

import Container from '@components/shared/Container'

import { bootScript, fontScript } from '../scripts/inline'

/** What a back-office page hands its frame (`c.render(content, props)`, routes/admin/index.tsx). */
export interface AdminPageProps {
  title: string
  current?: 'uebersicht' | 'termine' | 'teilnehmer' | 'stimmen'
  /** The way back, above the title. */
  back?: { href: string; label: string }
  /** The note after a write (`backOfficeNote` in server/back-office.ts). */
  note?: { text: string; tone: 'success' | 'error' }
}

/**
 * The back office's frame, rendered by its jsxRenderer and built from the site's own
 * tokens and components: the bar with the sections (from `md`), on phones the same
 * sections as a bar at the thumb, and the note line: the last write's note (`?ok=`),
 * or, empty and hidden until then, where lib/form.ts shows a refusal of a form
 * without a line of its own (`data-form-note`). It loads the site's script, which
 * sends every form by fetch. Behind basic auth; never indexed, never cached.
 */

const SECTIONS = [
  { id: 'uebersicht', href: '/admin', label: 'Übersicht' },
  { id: 'termine', href: '/admin/termine', label: 'Termine' },
  { id: 'teilnehmer', href: '/admin/teilnehmer', label: 'Teilnehmer' },
  { id: 'stimmen', href: '/admin/stimmen', label: 'Stimmen' },
] as const

const [name] = site.siteName.split(' ')

const noteLine = 'mb-6 border-l-6 border-fg bg-ground-alt px-4 py-3 text-base font-bold text-fg data-[tone=error]:border-danger data-[tone=error]:text-danger'

export default function AdminLayout({ title, current, back, note, children }: PropsWithChildren<AdminPageProps>) {
  const { stylesheet, script, fonts, dev } = assets()

  return (
    <html lang="de" dir="ltr">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
        <title>{`${title} – Verwaltung`}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content={site.themeColor} />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={site.themeColorDark} />
        <meta name="color-scheme" content="light dark" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <script>{raw(bootScript)}</script>
        {fonts.map((href) => (
          <link rel="preload" href={href} as="font" type="font/woff2" crossorigin="" />
        ))}
        <link rel="stylesheet" href={stylesheet} />
        <script>{raw(fontScript)}</script>
        {dev && <script type="module" src="/@vite/client" />}
        <script type="module" src={script} />
      </head>
      <body>
        <header class="border-b-2 border-line-bold bg-ground">
          <Container class="flex min-h-16 items-center gap-4">
            <a href="/admin" class="flex min-h-11 items-center gap-2 font-display text-[1.35rem] leading-none font-extrabold text-fg">
              {name}
              <span class="font-sans text-sm font-semibold text-fg-muted">Verwaltung</span>
            </a>
            <nav aria-label="Bereiche" class="ml-auto max-md:hidden">
              <ul role="list" class="flex items-center gap-1">
                {SECTIONS.map((section) => (
                  <li>
                    <a
                      href={section.href}
                      aria-current={section.id === current ? 'page' : undefined}
                      class="inline-flex min-h-12 items-center px-3 text-base font-semibold underline-offset-[0.2em] hover:underline hover:decoration-2 aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-[3px]"
                    >
                      {section.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </Container>
        </header>

        <main id="main" class="pt-8 pb-32 md:pb-20">
          <Container>
            {back && (
              <a
                href={back.href}
                class="mb-3 inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-fg-muted underline-offset-[0.2em] hover:text-fg hover:underline"
              >
                <span aria-hidden="true">←</span>
                {back.label}
              </a>
            )}
            {note ? (
              <p data-form-note role="status" data-tone={note.tone} class={noteLine}>
                {note.text}
              </p>
            ) : (
              <p data-form-note aria-live="polite" hidden class={noteLine}></p>
            )}
            {children}
          </Container>
        </main>

        <nav aria-label="Bereiche" class="surface-dark fixed inset-x-0 bottom-0 z-40 border-t-2 border-line-bold pb-[env(safe-area-inset-bottom)] md:hidden">
          <ul role="list" class="grid grid-cols-4">
            {SECTIONS.map((section) => (
              <li>
                <a
                  href={section.href}
                  aria-current={section.id === current ? 'page' : undefined}
                  class="flex min-h-14 items-center justify-center border-t-4 border-transparent px-1 text-center text-sm font-bold text-fg-muted aria-[current=page]:border-accent aria-[current=page]:text-fg"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </body>
    </html>
  )
}
