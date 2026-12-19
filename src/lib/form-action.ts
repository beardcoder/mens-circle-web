/** The address a form posts to: the page it is on, naming its action (`src/actions`). */
import type { ActionName } from '../actions'

export const formAction = (name: ActionName, query = ''): string => `?_action=${name}${query}`
