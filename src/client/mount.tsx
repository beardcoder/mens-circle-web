import type { FC } from 'hono/jsx'
import { render } from 'hono/jsx/dom'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each island's props are its own
type Mountable = { island: string; Component: FC<any> }

export function mount(islands: Mountable[]): void {
  const components = new Map(islands.map(({ island, Component }) => [island, Component]))

  for (const root of document.querySelectorAll<HTMLElement>('[data-island]')) {
    const Component = components.get(root.dataset.island ?? '')

    if (!Component || !root.isConnected) continue

    render(<Component {...JSON.parse(root.dataset.props ?? '{}')} />, root)
  }
}
