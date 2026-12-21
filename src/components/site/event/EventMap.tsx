/**
 * The BayernAtlas map of the evening's place, a client component: the web component
 * (`<bayern-atlas>`, an iframe of the Bavarian survey's map, which carries its own
 * attribution) loads only when the map is about to scroll into view, and a page without
 * a map loads nothing. Its script is a classic one, not `type="module"` as its docs
 * show: a module is fetched with CORS, and atlas.bayern.de allows only a few origins.
 * The file is a plain bundle, so it runs either way. Until the map answers a skeleton
 * pulses; if it cannot load, a line says so (the address and the route links stay).
 */
import { useEffect, useRef, useState } from 'hono/jsx'

import { island } from '@components/shared/island'

const SCRIPT_URL = 'https://atlas.bayern.de/wc.js'

interface BayernAtlas extends HTMLElement {
  addMarker(coordinate: [number, number], options?: { id?: string; label?: string }): string
}

interface Props {
  lat: number
  lng: number
  /** The place's name, the marker's label. */
  title: string
}

let script: Promise<void> | undefined

/** Loads the component script once, however many maps a page has. */
function loadScript(): Promise<void> {
  script ??= new Promise((resolve, reject) => {
    const element = Object.assign(document.createElement('script'), { src: SCRIPT_URL })

    element.addEventListener('load', () => resolve())
    element.addEventListener('error', () => reject(new Error(`Could not load ${SCRIPT_URL}`)))
    document.head.append(element)
  })

  return script
}

function EventMap({ lat, lng, title }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<BayernAtlas>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle')

  useEffect(() => {
    const map = canvas.current

    if (!root.current || !map) return

    // The iframe answers with `baLoad`; commands sent before it would be lost. A label
    // makes the marker selectable, which shows the place's name.
    const ready = (): void => {
      map.addMarker([lng, lat], { label: title })
      setState('ready')
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return

        observer.disconnect()
        setState('loading')
        loadScript().catch(() => setState('failed'))
      },
      { rootMargin: '200px' },
    )

    map.addEventListener('baLoad', ready, { once: true })
    observer.observe(root.current)

    return () => {
      observer.disconnect()
      map.removeEventListener('baLoad', ready)
    }
  }, [])

  return (
    <div
      ref={root}
      data-map
      data-state={state}
      role="region"
      aria-label="Karte zum Veranstaltungsort"
      class="group/map relative isolate block h-full overflow-hidden bg-ground-alt contain-[paint]"
    >
      <div class="relative size-full min-h-70 bg-ground-alt before:pointer-events-none before:absolute before:inset-0 before:z-1 before:animate-skeleton before:bg-line before:transition-opacity before:duration-200 before:ease-out group-data-[state=failed]/map:hidden group-data-[state=ready]/map:before:animate-none group-data-[state=ready]/map:before:opacity-0">
        <bayern-atlas
          ref={canvas}
          c={`${lng},${lat}`}
          z="16"
          ec_map_activation="true"
          ec_link_to_app="true"
          class="absolute inset-0 block size-full"
        ></bayern-atlas>
      </div>
      <p hidden={state !== 'failed'} class="p-card text-sm text-balance text-fg-muted">
        Die Karte lädt gerade nicht. Nutze die Adresse oder einen der Links zur Anfahrt.
      </p>
    </div>
  )
}

export default island('EventMap', EventMap)
