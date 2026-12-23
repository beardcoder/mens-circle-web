import { fileURLToPath } from 'node:url'

import { Hono, type Handler, type MiddlewareHandler } from 'hono'
import type { FC } from 'hono/jsx'

import type { AppEnv, PageContext } from '@lib/page'

type Metadata = Parameters<PageContext['render']>[1]

interface PageModule {
  default?: FC<object>
  load?: (c: PageContext) => unknown
  metadata?: Metadata | ((data: object, c: PageContext) => Metadata)
  GET?: Handler<AppEnv>
  POST?: [Handler<AppEnv>, ...Handler<AppEnv>[]]
  middleware?: MiddlewareHandler<AppEnv>[]
}

const urlOf = (file: string): string =>
  `/${file
    .replace(/\.tsx?$/, '')
    .replace(/(^|\/)(index|_middleware)$/, '')
    .replace(/\[(\w+)\]/g, ':$1')}`

const order = (file: string): string => `${/_middleware\.tsx?$/.test(file) ? 0 : 1}${urlOf(file).replaceAll(/:\w+/g, '\uffff')}`

const render = (page: PageModule, View: FC<object>) => async (c: PageContext) => {
  const data = ((await page.load?.(c)) ?? {}) as object

  if (data instanceof Response) return data

  const metadata = typeof page.metadata === 'function' ? page.metadata(data, c) : page.metadata

  return c.render(<View {...data} />, metadata as Metadata)
}

const pages = new Hono<AppEnv>()
let notFound = (c: PageContext): Response | Promise<Response> => c.text('Not Found', 404)

const files = [...new Bun.Glob('**/*.{ts,tsx}').scanSync(fileURLToPath(new URL('pages/', import.meta.url)))]

for (const file of files.sort((a, b) => (order(a) < order(b) ? -1 : 1))) {
  const page = (await import(/* @vite-ignore */ `./pages/${file}`)) as PageModule
  const url = urlOf(file)

  if (page.middleware) pages.use(url === '/' ? '*' : `${url}/*`, ...page.middleware)

  if (page.default && url === '/404') notFound = render(page, page.default)
  else if (page.default) pages.get(url, render(page, page.default))

  if (page.GET) pages.get(url, page.GET)

  if (page.POST) pages.post(url, ...page.POST)
}

export { notFound }

export default pages
