import { $ } from 'bun'

const assets = [
  'public',
  'dist/assets',
  'dist/.vite/manifest.json',
  'drizzle',
  'src/assets/fonts/big-shoulders-display.woff2',
  'src/assets/fonts/public-sans.woff2',
]

await $`bun --bun vite build`
await $`bun compile --no-script server.ts ${assets.flatMap((asset) => ['--asset', asset])} --outfile build/mens-circle`
