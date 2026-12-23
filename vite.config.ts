import { readdirSync } from 'node:fs'

import devServer, { defaultOptions } from '@hono/vite-dev-server'
import bunAdapter from '@hono/vite-dev-server/bun'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const version = (major: number, minor = 0): number => (major << 16) | (minor << 8)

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
      injectClientScript: false,
      exclude: [...defaultOptions.exclude, /^\/src\/.+/],
    }),
  ],
  css: {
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
