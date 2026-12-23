import site from '@data/site.json'
import type { PageContext } from '@lib/page'
import { formatDateLong } from '@lib/time'
import { readPublishedEvent } from '@server/db/queries'

import Flyer from '@components/site/Flyer'
import PrintLayout from '@layouts/PrintLayout'

export const GET = (c: PageContext) => {
  const { status, event } = readPublishedEvent(c.req.param('slug') ?? '')

  if (status === 'not-found') return c.notFound()

  if (!event) {
    return c.text('Der Termin ist gerade nicht abrufbar. Bitte versuche es später erneut.', 503, { 'Cache-Control': 'no-store', 'Retry-After': '30' })
  }

  const page = (
    <PrintLayout title={`Flyer: ${formatDateLong(event.event_date)} | ${site.siteName}`}>
      <Flyer event={event} siteUrl={c.var.site} />
    </PrintLayout>
  )

  return c.html(`<!DOCTYPE html>${String(page)}`)
}
