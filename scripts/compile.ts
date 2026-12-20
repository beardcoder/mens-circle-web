/**
 * The server compiled to machine code ahead of time (`bun compile`, Bun's AOT
 * compiler): one executable, build/mens-circle, that the image runs. It carries every
 * file the server reads at run time, at the path it reads it from (`--asset`), and runs
 * from any directory. `bun compile` and `bun run compile` both run this.
 */
import { $ } from 'bun'

const assets = [
  // Favicons, share images, robots.txt (http/static.ts).
  'public',
  // The build's hashed assets and its manifest (scripts/build.ts, run first).
  'dist/assets',
  // The migrations, applied when the database opens (server.ts names the folder).
  'drizzle',
  // The flyer's and the mails' fonts (routes/event-flyer.ts, routes/mail-fonts.ts).
  'src/assets/pdf-fonts',
  'src/assets/mail',
  // Read by fontkit (pdfkit) when it loads.
  'node_modules/unicode-properties/data.trie',
]

await $`bun scripts/build.ts`
await $`bun compile --no-script server.ts ${assets.flatMap((asset) => ['--asset', asset])} --outfile build/mens-circle`
