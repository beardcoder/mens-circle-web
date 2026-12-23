import type { FC } from 'hono/jsx'

export const inBrowser = typeof document !== 'undefined'

type Island<P> = FC<P> & { island: string; Component: FC<P> }

export function island<P extends object>(name: string, Component: FC<P>): Island<P> {
  const Root: FC<P> = (props) => (
    <div data-island={name} data-props={JSON.stringify(props)} class="contents">
      <Component {...props} />
    </div>
  )

  return Object.assign(Root, { island: name, Component })
}
