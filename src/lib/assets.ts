export type ViteManifest = Record<string, { file: string; imports?: string[] }>

const STYLESHEET = 'src/styles/global.css'
const SCRIPTS = { site: 'src/client/site.ts', admin: 'src/client/admin.ts' }
const FONTS = ['src/assets/fonts/big-shoulders-display.woff2', 'src/assets/fonts/public-sans.woff2']

let manifest: ViteManifest | null = null

export const useAssets = (built: ViteManifest): void => {
  manifest = built
}

const linked = (source: string): string => `/${manifest?.[source]?.file ?? source}`

const chunks = (source: string): string[] => (manifest?.[source]?.imports ?? []).map(linked)

export const assets = (script: keyof typeof SCRIPTS = 'site'): { stylesheet: string; script: string; chunks: string[]; fonts: string[]; dev: boolean } => ({
  stylesheet: linked(STYLESHEET),
  script: linked(SCRIPTS[script]),
  chunks: chunks(SCRIPTS[script]),
  fonts: FONTS.map(linked),
  dev: manifest === null,
})

export const assetUrl = (source: string): string => linked(`src/assets/${source}`)
