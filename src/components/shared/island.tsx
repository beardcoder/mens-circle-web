/**
 * Client components. `island(name, Component)` renders the component on the server like
 * any other, inside a root that names it and carries its props as JSON (`data-island`,
 * `data-props`; `display: contents`, so the root takes no part in the layout). The
 * browser bundle (src/client/) renders it once more into that root with hono/jsx/dom,
 * and from then on its hooks run: state, effects, handlers. Props are plain data; an
 * island takes no children. An island inside another one is rendered by the outer one.
 */
import type { FC } from 'hono/jsx'

/**
 * Whether this render runs in the browser. Markup that only works with the script (a
 * picker, a form's own checks switched off) renders there; the server's stays inert.
 */
export const inBrowser = typeof document !== 'undefined'

export type Island<P> = FC<P> & { island: string; Component: FC<P> }

export function island<P extends object>(name: string, Component: FC<P>): Island<P> {
  const Root: FC<P> = (props) => (
    <div data-island={name} data-props={JSON.stringify(props)} class="contents">
      <Component {...props} />
    </div>
  )

  return Object.assign(Root, { island: name, Component })
}
