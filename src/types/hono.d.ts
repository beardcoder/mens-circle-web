import 'hono'

import type { AdminPageProps } from '@layouts/AdminLayout'
import type { SitePageProps } from '@layouts/SiteLayout'

declare module 'hono' {
  interface ContextRenderer {
    (content: string | Promise<string>, props: SitePageProps | AdminPageProps): Response | Promise<Response>
  }
}
