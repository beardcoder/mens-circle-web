/**
 * What a page hands `c.render(content, props)`: the props of the frame its area's
 * jsxRenderer draws (SiteLayout for the public pages, AdminLayout in the back office).
 */
import 'hono'

import type { AdminPageProps } from '@layouts/AdminLayout'
import type { SitePageProps } from '@layouts/SiteLayout'

declare module 'hono' {
  interface ContextRenderer {
    (content: string | Promise<string>, props: SitePageProps | AdminPageProps): Response | Promise<Response>
  }
}
