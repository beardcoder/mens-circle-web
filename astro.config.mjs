import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import sitemap from '@astrojs/sitemap'
import bun from '@igloczek/astro-bun-adapter'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, fontProviders, memoryCache } from 'astro/config'
import icon from 'astro-icon'

const siteUrl = process.env.PUBLIC_SITE_URL || 'https://mens-circle.de'
const { hostname: siteHostname, protocol: siteProtocol } = new URL(siteUrl)

const umamiOrigin = process.env.PUBLIC_UMAMI_ID && process.env.PUBLIC_UMAMI_ENDPOINT ? new URL(process.env.PUBLIC_UMAMI_ENDPOINT).origin : ''

const ATLAS = 'https://atlas.bayern.de'

/** Hashes of the head's inline scripts (src/scripts/inline.ts), exactly as rendered. */
/** @param {string} file */
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
/** @param {string} code @returns {`sha256-${string}`} */
const sha256 = (code) => `sha256-${createHash('sha256').update(code).digest('base64')}`

const inlineScriptHashes = [
  read('./src/scripts/boot.js'),
  read('./src/scripts/load-fonts.js'),
  JSON.stringify(JSON.parse(read('./src/scripts/speculation-rules.json'))),
].map(sha256)

export default defineConfig({
  site: siteUrl,

  security: {
    allowedDomains: [
      {
        hostname: siteHostname,
        protocol: siteProtocol.replace(':', ''),
      },
    ],
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        `connect-src 'self'${umamiOrigin ? ` ${umamiOrigin}` : ''}`,
        `frame-src ${ATLAS}`,
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: {
        resources: ["'self'", ATLAS, ...(umamiOrigin ? [umamiOrigin] : [])],
        hashes: inlineScriptHashes,
      },
      styleDirective: { resources: ["'self'", "'unsafe-inline'"] },
    },
  },
  cache: {
    provider: memoryCache({ max: 64, query: { include: [] } }),
  },
  output: 'server',
  adapter: bun({ mode: 'standalone', bodySizeLimit: 1_048_576 }),
  vite: {
    plugins: [tailwindcss()],
    ssr: { noExternal: process.argv.includes('build') || undefined, external: ['sharp', 'pdfkit', 'nodemailer'] },
    css: {
      transformer: 'lightningcss',
    },
    build: {
      cssMinify: 'lightningcss',
      cssTarget: ['chrome111', 'edge111', 'firefox113', 'safari16.4'],
    },
  },
  trailingSlash: 'never',
  redirects: {
    '/events': '/event',
    '/events/[slug]': '/event/[slug]',
    '/ueber-uns': '/#abend',
    '/home': '/',
    '/atemuebung': '/',
    '/atemuebung/app': '/',
  },
  build: {
    assets: 'assets',
    inlineStylesheets: 'auto',
  },
  fonts: [
    {
      name: 'Big Shoulders Display',
      display: 'optional',
      cssVariable: '--font-big-shoulders',
      provider: fontProviders.local(),
      options: {
        variants: [{ src: ['./src/assets/fonts/big-shoulders-display.woff2'], weight: '100 900', style: 'normal' }],
      },
      fallbacks: ['Arial Narrow', 'sans-serif'],
    },
    {
      name: 'Public Sans',
      display: 'optional',
      cssVariable: '--font-public-sans',
      provider: fontProviders.local(),
      options: {
        variants: [{ src: ['./src/assets/fonts/public-sans.woff2'], weight: '100 900', style: 'normal' }],
      },
      fallbacks: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
    },
  ],
  integrations: [
    icon(),
    sitemap({
      customPages: [new URL('/', siteUrl).href, new URL('/event', siteUrl).href],

      customSitemaps: [new URL('/sitemap-events.xml', siteUrl).href],

      filter: (page) => !page.includes('/admin'),

      serialize(item) {
        const url = new URL(item.url)

        if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/, '')

        return { ...item, url: url.href }
      },
    }),
  ],
})
