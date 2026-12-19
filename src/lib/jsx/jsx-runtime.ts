/**
 * The JSX runtime of every view: JSX becomes an HTML string on the server, synchronously,
 * with no virtual DOM and no client side. Text and attribute values are escaped; only an
 * `Html` value (another element, or `raw()` on purpose) is inserted as markup. Attributes
 * render as Astro rendered them: `null`, `undefined` and `false` drop out (`aria-*` reads
 * "false"), `true` is the bare name of a boolean or `data-*` attribute and "true" elsewhere.
 * `set:html` puts trusted markup inside an element (JSON-LD, a rendered description).
 */
import { escapeHtml } from '../html'

/** Markup that is already safe: rendered elements, or `raw()` on purpose. */
export class Html {
  constructor(readonly value: string) {}

  toString(): string {
    return this.value
  }
}

export type Child = Html | string | number | boolean | null | undefined | readonly Child[]

type AttributeValue = string | number | boolean | null | undefined

export interface HtmlAttributes {
  class?: string | undefined
  style?: string | undefined
  /** Trusted markup as the element's content (never a visitor's text). */
  'set:html'?: string | Html | undefined
  children?: Child
  [attribute: string]: AttributeValue | Child
}

type Component<P = Record<string, unknown>> = (props: P) => Html | null

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

/** Attributes whose presence is the value (`hidden`, `required`, any `data-*`); any other `true` is written out. */
const BOOLEAN =
  /^(?:allowfullscreen|async|autofocus|autoplay|checked|controls|default|defer|disabled|formnovalidate|hidden|inert|ismap|itemscope|loop|multiple|muted|nomodule|novalidate|open|playsinline|readonly|required|reversed|selected)$/

/** Attributes that read "false" instead of disappearing. */
const ENUMERATED = /^(?:aria-.+|contenteditable|draggable|spellcheck)$/

const attribute = (name: string, value: unknown): string => {
  if (value === null || value === undefined) return ''

  if (value === false) return ENUMERATED.test(name) ? ` ${name}="false"` : ''

  if (value === true) return BOOLEAN.test(name) || name.startsWith('data-') ? ` ${name}` : ` ${name}="true"`

  return ` ${name}="${String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`
}

export const renderChild = (child: Child): string => {
  if (child === null || child === undefined || typeof child === 'boolean') return ''

  if (child instanceof Html) return child.value

  if (Array.isArray(child)) return child.map(renderChild).join('')

  return escapeHtml(child)
}

const element = (tag: string, { children, 'set:html': inner, ...attributes }: HtmlAttributes): Html => {
  let open = `<${tag}`

  for (const [name, value] of Object.entries(attributes)) open += attribute(name, value)

  if (VOID.has(tag)) return new Html(`${open}>`)

  const content = inner === undefined ? renderChild(children) : String(inner)

  return new Html(`${open}>${content}</${tag}>`)
}

export const Fragment = ({ children }: { children?: Child }): Html => new Html(renderChild(children))

export function jsx(type: string | Component<never>, props: Record<string, unknown>): Html {
  if (typeof type === 'function') return (type as Component)(props) ?? new Html('')

  return element(type, props as HtmlAttributes)
}

export { jsx as jsxs, jsx as jsxDEV }

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace JSX {
  export type Element = Html
  export type ElementType = string | Component<never>
  export interface ElementChildrenAttribute {
    children: unknown
  }
  export interface IntrinsicElements {
    [tag: string]: HtmlAttributes
  }
}
