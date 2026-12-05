/** Ends the back office's session; POST only, so no link or prefetch signs anyone out. */
import type { APIRoute } from 'astro'

import { signOut } from '@lib/server/session'

export const prerender = false

export const POST: APIRoute = ({ cookies, redirect }) => {
  signOut(cookies)

  return redirect('/admin/login', 303)
}
