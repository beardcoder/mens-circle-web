import type { PropsWithChildren } from '@kitajs/html'

interface Props extends PropsWithChildren {
  title: string
}

export default function Term({ title, children }: Props) {
  return (
    <li class="border-l-4 border-accent pl-5">
      <h3 class="text-sub">{title}</h3>
      <p class="mt-3">{children}</p>
    </li>
  )
}
