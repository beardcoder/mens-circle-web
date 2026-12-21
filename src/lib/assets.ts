/**
 * What the pages link from the browser's build. `vite build` writes the files with
 * hashed names and `dist/.vite/manifest.json`, which the server hands in at start
 * (`useAssets`); without it (the Vite dev server, in-process tests) every link is the
 * source path, which Vite serves itself.
 */

/** Vite's manifest: source path → built file. */
export type ViteManifest = Record<string, { file: string }>

const STYLESHEET = 'src/styles/global.css'
const SCRIPT = 'src/client/site.ts'
/** The faces every page preloads. */
const FONTS = ['src/assets/fonts/big-shoulders-display.woff2', 'src/assets/fonts/public-sans.woff2']

let manifest: ViteManifest | null = null

export const useAssets = (built: ViteManifest): void => {
  manifest = built
}

/** A source file as the page links it: its built file, or (without a build) the source itself. */
const linked = (source: string): string => `/${manifest?.[source]?.file ?? source}`

export const assets = (): { stylesheet: string; script: string; fonts: string[]; dev: boolean } => ({
  stylesheet: linked(STYLESHEET),
  script: linked(SCRIPT),
  fonts: FONTS.map(linked),
  // Vite's own client (hot reload) loads only without a build.
  dev: manifest === null,
})

/** A file under `src/assets/` (`images/markus-kreis-480.avif`) as the page links it. */
export const assetUrl = (source: string): string => linked(`src/assets/${source}`)
