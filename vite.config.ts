/**
 * Vite, as in Hono's hono-vite-jsx example. `vite` (`bun run dev`, run on Bun for
 * bun:sqlite) serves the Hono app (src/app.tsx) through @hono/vite-dev-server and,
 * straight from src/, the stylesheet (Tailwind), the site's script and the files under
 * src/assets, reloading on change. `vite build` writes what the browser loads into
 * dist/assets with hashed names, and dist/.vite/manifest.json, which the server reads
 * (lib/assets.ts). The server itself is not bundled by Vite: Bun runs it, and
 * `bun compile` compiles it (scripts/compile.ts).
 */
import { readdirSync } from 'node:fs'

import devServer, { defaultOptions } from '@hono/vite-dev-server'
import bunAdapter from '@hono/vite-dev-server/bun'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const version = (major: number, minor = 0): number => (major << 16) | (minor << 8)

/** The photos, entries of their own so the manifest names their hashed files. */
const images = readdirSync('src/assets/images').map((name) => `src/assets/images/${name}`)

export default defineConfig(({ command }) => ({
  resolve: {
    tsconfigPaths: true,
    alias: command === 'build' ? [{ find: /^hono\/jsx(\/jsx-runtime|\/jsx-dev-runtime)?$/, replacement: 'hono/jsx/dom$1' }] : [],
  },
  server: { port: 4321 },
  plugins: [
    tailwindcss(),
    devServer({
      entry: 'src/app.tsx',
      adapter: bunAdapter,
      // The layouts load Vite's client themselves (lib/assets.ts), so the CSP needs no inline script.
      injectClientScript: false,
      // Vite serves the sources (stylesheet, script, fonts, images) itself.
      exclude: [...defaultOptions.exclude, /^\/src\/.+/],
    }),
  ],
  css: {
    // Nesting and `light-dark()` lowered for Chrome and Edge 111, Firefox 113, Safari 16.4.
    transformer: 'lightningcss',
    lightningcss: {
      targets: { chrome: version(111), edge: version(111), firefox: version(113), safari: version(16, 4), ios_saf: version(16, 4) },
      drafts: { customMedia: true },
    },
  },
  build: {
    manifest: true,
    cssMinify: 'lightningcss',
    rollupOptions: { input: ['src/client/site.ts', 'src/client/admin.ts', 'src/styles/global.css', ...images] },
  },
}))
