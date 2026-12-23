import { useEffect, useState } from 'hono/jsx'

import { listenToNotes, type Said } from '@components/shared/Form'
import { island } from '@components/shared/island'

function PageNote({ note }: { note: Said }) {
  const [said, setSaid] = useState(note)

  useEffect(() => listenToNotes(setSaid), [])

  return (
    <p
      role="status"
      hidden={!said}
      data-tone={said?.tone}
      class="mb-6 border-l-6 border-fg bg-ground-alt px-4 py-3 text-base font-bold text-fg data-[tone=error]:border-danger data-[tone=error]:text-danger"
    >
      {said?.text}
    </p>
  )
}

export default island('PageNote', PageNote)
