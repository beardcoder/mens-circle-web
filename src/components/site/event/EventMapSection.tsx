import type { EventDTO } from '@features/events/event'
import { fullAddress } from '@lib/format'
import { cx } from '@lib/jsx'
import { link } from '@lib/ui'

import Button from '@components/site/ui/Button'
import Section from '@components/site/ui/Section'

interface Props {
  /** Address stays visible even when coordinates or the map are unavailable. */
  event: EventDTO
}

/**
 * Anfahrt: the address, the BayernAtlas web component (`<bayern-atlas>`, an iframe of
 * the Bavarian survey's map, which carries its own attribution) whose script loads
 * only when the map is about to scroll into view (`EventMapSection.client.ts`), and
 * the route links, which work even when the map cannot draw itself.
 */
export default function EventMapSection({ event }: Props) {
  const lat = event.latitude
  const lng = event.longitude
  const hasMap = lat !== null && lng !== null

  const address = fullAddress({ street: event.street, postalCode: event.postal_code, city: event.city })
  const destination = hasMap ? `${lat},${lng}` : address || event.location

  return (
    <Section id="anfahrt" labelledby="anfahrt-title" class="scroll-mt-14" innerClass="grid items-start gap-x-grid gap-y-8 lg:grid-cols-12">
      <div class={cx('min-w-0', hasMap ? 'lg:order-2 lg:col-span-4 lg:col-start-9 lg:pt-8' : 'lg:col-span-8')}>
        <h2 id="anfahrt-title" class="max-w-[10em] text-section text-fg">
          Hier treffen wir uns.
        </h2>
        {event.location && <p class="mt-6 text-xl font-bold text-fg">{event.location}</p>}
        {address && <p class="mt-2 text-md text-fg-soft">{address}</p>}
        {event.location_details && <p class="mt-4 whitespace-pre-line text-base text-fg-muted">{event.location_details}</p>}
        <div class="mt-6 grid justify-items-start gap-3">
          <Button
            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`}
            variant="secondary"
            target="_blank"
            rel="noopener"
            class="max-sm:w-full"
          >
            Anfahrt mit Google Maps
          </Button>
          {hasMap && (
            <Button href={`https://atlas.bayern.de/?c=${lng},${lat}&z=16&crh=true`} variant="secondary" target="_blank" rel="noopener" class="max-sm:w-full">
              Im BayernAtlas öffnen
            </Button>
          )}
        </div>
      </div>

      {hasMap && (
        <div class="min-w-0 lg:col-span-7 lg:row-start-1">
          {/* A fixed frame so the map can never push the page around as it loads. */}
          <div class="aspect-4/3 overflow-clip border-2 border-line-bold has-data-[state=failed]:aspect-auto sm:aspect-video">
            <div
              data-map
              data-state="idle"
              data-lat={lat}
              data-lng={lng}
              data-title={event.location}
              role="region"
              aria-label="Karte zum Veranstaltungsort"
              class="group/map relative isolate block h-full overflow-hidden bg-ground-alt contain-[paint]"
            >
              <div class="relative size-full min-h-70 bg-ground-alt before:pointer-events-none before:absolute before:inset-0 before:z-1 before:animate-skeleton before:bg-line before:transition-opacity before:duration-200 before:ease-out group-data-[state=failed]/map:hidden group-data-[state=ready]/map:before:animate-none group-data-[state=ready]/map:before:opacity-0">
                <bayern-atlas
                  data-map-canvas
                  c={`${lng},${lat}`}
                  z="16"
                  ec_map_activation="true"
                  ec_link_to_app="true"
                  class="absolute inset-0 block size-full"
                ></bayern-atlas>
              </div>
              <p data-map-fallback hidden class="p-card text-sm text-balance text-fg-muted">
                Die Karte lädt gerade nicht. Nutze die Adresse oder einen der Links zur Anfahrt.
              </p>
            </div>
          </div>

          <p class="mt-3 text-sm text-fg-muted">
            Karte:{' '}
            <a href="https://atlas.bayern.de" target="_blank" rel="noopener" class={link}>
              BayernAtlas
            </a>
            , Bayerische Vermessungsverwaltung
          </p>
        </div>
      )}
    </Section>
  )
}
