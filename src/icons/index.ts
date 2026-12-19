/**
 * The icons as components: each SVG file's markup, with the attributes a view passes
 * (`class`, `aria-hidden`) after its own. `xmlns` is left out, as inline SVG needs none.
 */
import { Html } from '@lib/jsx'

import arrow from './arrow.svg' with { type: 'text' }
import calendar from './calendar.svg' with { type: 'text' }
import chevronUp from './chevron-up.svg' with { type: 'text' }
import close from './close.svg' with { type: 'text' }
import menu from './menu.svg' with { type: 'text' }
import socialEmail from './social-email.svg' with { type: 'text' }
import socialGoogle from './social-google.svg' with { type: 'text' }
import socialPhone from './social-phone.svg' with { type: 'text' }
import socialWhatsapp from './social-whatsapp.svg' with { type: 'text' }
import themeAuto from './theme-auto.svg' with { type: 'text' }
import themeDark from './theme-dark.svg' with { type: 'text' }
import themeLight from './theme-light.svg' with { type: 'text' }

export interface IconProps {
  class?: string
  'aria-hidden'?: 'true' | boolean
  [attribute: string]: string | boolean | undefined
}

export type Icon = (props: IconProps) => Html

const escapeAttribute = (value: string): string => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')

const icon = (markup: string): Icon => {
  const [, attributes = '', inner = ''] = /<svg([^>]*)>([\s\S]*)<\/svg>/.exec(markup.trim()) ?? []
  const own = attributes.replace(/\s+xmlns="[^"]*"/, '').trim()

  return (props) => {
    const extra = Object.entries(props)
      .filter(([, value]) => value !== undefined && value !== false)
      .map(([name, value]) => (value === true ? ` ${name}="true"` : ` ${name}="${escapeAttribute(String(value))}"`))
      .join('')

    return new Html(`<svg ${own}${extra}>${inner.trim()}</svg>`)
  }
}

export const Arrow = icon(arrow)
export const Calendar = icon(calendar)
export const ChevronUp = icon(chevronUp)
export const Close = icon(close)
export const Menu = icon(menu)
export const SocialEmail = icon(socialEmail)
export const SocialGoogle = icon(socialGoogle)
export const SocialPhone = icon(socialPhone)
export const SocialWhatsapp = icon(socialWhatsapp)
export const ThemeAuto = icon(themeAuto)
export const ThemeDark = icon(themeDark)
export const ThemeLight = icon(themeLight)
