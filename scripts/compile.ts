/**
 * The server compiled to machine code ahead of time (`bun compile`, Bun's AOT
 * compiler): one executable, build/mens-circle, that the image runs. It carries every
 * file the server reads at run time, at the path it reads it from (`--asset`), and runs
 * from any directory. `bun compile` and `bun run compile` both run this.
 */
import { $ } from 'bun'

const assets = [
  // Favicons, share images, robots.txt (served by src/app.tsx).
  'public',
  // The browser's build (`vite build`, run first); not the browser checks' screenshots in dist/.
  'dist/assets',
  'dist/.vite/manifest.json',
  // The migrations, applied when the database opens (server/db/client.ts).
  'drizzle',
  // The flyer's fonts (server/flyer.ts) and the mails' (/fonts/mail in src/app.tsx).
  'src/assets/pdf-fonts',
  'src/assets/fonts/big-shoulders-display.woff2',
  'src/assets/fonts/public-sans.woff2',
  // Read by fontkit (pdfkit) when it loads.
  'node_modules/unicode-properties/data.trie',
]

await $`bun --bun vite build`
await $`bun compile --no-script server.ts ${assets.flatMap((asset) => ['--asset', asset])} --outfile build/mens-circle`
