/** Behaviour of EventMapSection.tsx; runs on every page (src/client/site.ts). */

/**
 * The BayernAtlas web component; it defines `<bayern-atlas>`. A classic script, not
 * `type="module"` as its docs show: a module is fetched with CORS, and atlas.bayern.de
 * allows only a few origins. The file is a plain bundle, so it runs either way.
 */
const SCRIPT_URL = 'https://atlas.bayern.de/wc.js'

interface BayernAtlas extends HTMLElement {
  addMarker(coordinate: [number, number], options?: { id?: string; label?: string }): string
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

function fail(root: HTMLElement): void {
  const fallback = root.querySelector<HTMLElement>('[data-map-fallback]')

  root.dataset.state = 'failed'

  if (fallback) fallback.hidden = false
}

async function draw(root: HTMLElement): Promise<void> {
  const map = root.querySelector<BayernAtlas>('[data-map-canvas]')

  if (!map) return

  const { lat, lng, title = '' } = root.dataset

  root.dataset.state = 'loading'

  // The iframe answers with `baLoad`; commands sent before it would be lost.
  map.addEventListener(
    'baLoad',
    () => {
      // A label makes the marker selectable, which shows the place's name.
      map.addMarker([Number(lng), Number(lat)], { label: title })
      root.dataset.state = 'ready'
    },
    { once: true },
  )

  try {
    await loadScript()
  } catch {
    fail(root)
  }
}

/** The component loads only when the map is about to scroll into view; a page without a map loads nothing. */
function initMaps(): void {
  const roots = document.querySelectorAll<HTMLElement>('[data-map]')

  if (roots.length === 0) return

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue

        observer.unobserve(entry.target)
        void draw(entry.target as HTMLElement)
      }
    },
    { rootMargin: '200px' },
  )

  for (const root of roots) observer.observe(root)
}

initMaps()
