/**
 * What the pages link from the browser's build. `vite build` writes the files with
 * hashed names and `dist/.vite/manifest.json`, which the server hands in at start
 * (`useAssets`); without it (the Vite dev server, in-process tests) every link is the
 * source path, which Vite serves itself.
 */

/** Vite's manifest: source path → built file, and the chunks a script imports. */
export type ViteManifest = Record<string, { file: string; imports?: string[] }>

const STYLESHEET = 'src/styles/global.css'
const SCRIPTS = { site: 'src/client/site.ts', admin: 'src/client/admin.ts' }
/** The faces every page preloads. */
const FONTS = ['src/assets/fonts/big-shoulders-display.woff2', 'src/assets/fonts/public-sans.woff2']

let manifest: ViteManifest | null = null

export const useAssets = (built: ViteManifest): void => {
  manifest = built
}

/** A source file as the page links it: its built file, or (without a build) the source itself. */
const linked = (source: string): string => `/${manifest?.[source]?.file ?? source}`

/** The chunks a built script imports (the client components' runtime), preloaded beside it. */
const chunks = (source: string): string[] => (manifest?.[source]?.imports ?? []).map(linked)

export const assets = (script: keyof typeof SCRIPTS = 'site'): { stylesheet: string; script: string; chunks: string[]; fonts: string[]; dev: boolean } => ({
  stylesheet: linked(STYLESHEET),
  script: linked(SCRIPTS[script]),
  chunks: chunks(SCRIPTS[script]),
  fonts: FONTS.map(linked),
  // Vite's own client (hot reload) loads only without a build.
  dev: manifest === null,
})

/** A file under `src/assets/` (`images/markus-kreis-480.avif`) as the page links it. */
export const assetUrl = (source: string): string => linked(`src/assets/${source}`)
