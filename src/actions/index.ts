/**
 * Every Astro Action, called as `actions.<name>` (`actions.admin.event.publish`):
 * the public forms, and the back office's writes, which the middleware runs only as
 * plain forms on a page under `/admin`.
 */
import { admin } from './admin'
import { forms } from './forms'

export const server = { ...forms, admin }
