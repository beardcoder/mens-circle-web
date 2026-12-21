import site from '@data/site.json'
import type { EventRecord } from '@lib/event'
import { textBlocks } from '@lib/text'
import { link } from '@lib/ui'

import Prose from '@components/site/ui/Prose'
import Section from '@components/site/ui/Section'

interface Props {
  event: EventRecord
}

export default function EventStory({ event }: Props) {
  return (
    <Section ground="alt" labelledby="ueber-den-abend" innerClass="grid items-start gap-x-grid gap-y-8 lg:grid-cols-12">
      {/* The heading stays beside the text while it is read. */}
      <div class="min-w-0 lg:sticky lg:top-[calc(var(--spacing-header)+5.5rem)] lg:col-span-5">
        <h2 id="ueber-den-abend" class="max-w-[10em] scroll-mt-14 text-section text-fg">
          Was dich an dem Abend erwartet
        </h2>
        <p class="mt-6 text-base text-fg-muted lg:mt-8">
          Wenn du vor dem Abend eine Frage hast,{' '}
          <a class={link} href={`mailto:${site.contactEmail}`}>
            schreib mir.
          </a>
          <span class="mt-2 block">Markus</span>
        </p>
      </div>
      <div class="min-w-0 lg:col-span-6 lg:col-start-7">
        {event.description ? (
          <Prose>
            {textBlocks(event.description).map((block) =>
              block.list ? (
                <ul>
                  {block.lines.map((line) => (
                    <li>{line}</li>
                  ))}
                </ul>
              ) : (
                <p>
                  {block.lines.map((line, i) => (
                    <>
                      {i > 0 && <br />}
                      {line}
                    </>
                  ))}
                </p>
              ),
            )}
          </Prose>
        ) : (
          <Prose>
            <p>
              Vielleicht geht dir etwas von der Arbeit nach. Vielleicht gibt es auch etwas, worüber du dich gerade freust. Beides kannst du in der Runde
              erzählen.
            </p>
            <p>Wir vereinbaren vorher, dass wir Persönliches für uns behalten. Wer spricht, kann ausreden. Einen Rat geben wir, wenn jemand darum bittet.</p>
          </Prose>
        )}
        <div class="mt-10 border-l-4 border-accent pl-5">
          <h3 class="text-sub text-fg">Wenn du zum ersten Mal kommst</h3>
          <p class="mt-3 max-w-measure text-md text-fg-soft">
            Du kannst ohne Vorbereitung kommen. Ich erkläre den Ablauf zu Beginn. Wenn wir eine Atem- oder Körperübung machen, entscheidest du, ob du mitmachst.
          </p>
        </div>
      </div>
    </Section>
  )
}
