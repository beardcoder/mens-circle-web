/**
 * Who may reach the back office, checked on the server for every request and every
 * host action: the middleware sends anyone without a session to the sign-in, and a
 * host action refuses unless posted as a form from a page under `/admin` with a
 * session. Hiding a button is never the check.
 */
import { type ActionAPIContext, ActionError } from 'astro:actions'

import { signedIn } from './session'

const BACK_OFFICE = /^\/admin(?:\/|$)/

export const LOGIN_PATH = '/admin/login'

export const inBackOffice = (pathname: string): boolean => BACK_OFFICE.test(pathname)

/** A back-office action runs only as a form posted from a page under `/admin` (never over `/_actions`): elsewhere it does not exist. */
export const requireBackOfficeForm = (context: ActionAPIContext): void => {
  if (!inBackOffice(context.url.pathname)) throw new ActionError({ code: 'NOT_FOUND' })
}

/** The host's actions: from the back office, and only with a session. */
export const requireHost = (context: ActionAPIContext): void => {
  requireBackOfficeForm(context)

  if (!signedIn(context.cookies)) throw new ActionError({ code: 'UNAUTHORIZED', message: 'Bitte melde dich an.' })
}
