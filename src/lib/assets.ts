/**
 * The build's files as the pages link them (`scripts/build.ts` writes the manifest,
 * the server hands it in at start): the stylesheet, the site's script, the fonts to
 * preload and every hashed file by its source path under `src/assets/`. Without a
 * build (in-process tests) the links are plain paths.
 */
export interface AssetManifest {
  stylesheet: string
  script: string
  /** The fonts every page preloads. */
  fonts: string[]
  /** `images/markus-kreis-480.avif` → `/assets/markus-kreis-480.<hash>.avif` */
  files: Record<string, string>
}

let manifest: AssetManifest = { stylesheet: '/assets/site.css', script: '/assets/site.js', fonts: [], files: {} }

export const useAssets = (built: AssetManifest): void => {
  manifest = built
}

export const assets = (): AssetManifest => manifest

/** A file under `src/assets/` as the page links it. */
export const assetUrl = (source: string): string => manifest.files[source] ?? `/assets/${source}`
