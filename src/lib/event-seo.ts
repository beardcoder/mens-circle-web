import site from '@data/site.json'
import { type EventDTO, eventPlace } from '@lib/event'
import { eventDay, formatDateLong, formatDayMonthYear, formatTimeRange, zonedTime } from '@lib/time'

const DESCRIPTION_LIMIT = 200
const TITLE_LIMIT = 60

export const OG_DEFAULT_IMAGE = '/images/og-default.png?v=15'

const oneLine = (value: string): string => value.replace(/[ \t\r\n]+/g, ' ').trim()

function truncate(text: string, limit = DESCRIPTION_LIMIT): string {
  if (text.length <= limit) return text

  const cut = text.slice(0, limit - 1)
  const space = cut.lastIndexOf(' ')
  const kept = space > limit / 2 ? cut.slice(0, space) : cut

  return `${kept.replace(/[\s.,;:–-]+$/, '')}…`
}

const eventName = (event: EventDTO): string => oneLine(event.title) || site.siteName

const eventWhen = (event: EventDTO): string => [formatDateLong(event.event_date), formatTimeRange(event.start_time, event.end_time)].filter(Boolean).join(', ')

export const eventWhenWhere = (event: EventDTO): string => {
  const when = eventWhen(event)
  const place = eventPlace(event)

  return when ? `${when} in ${place}` : `Männerkreis in ${place}`
}

function statusSentence(event: EventDTO): string {
  if (event.is_past) return 'Dieser Abend hat bereits stattgefunden.'

  if (event.is_full) return 'Der Abend ist ausgebucht.'

  return `Noch ${event.available_spots} von ${event.max_participants} Plätzen frei.`
}

const asSentence = (text: string): string => (/[.!?…]$/.test(text) ? text : `${text}.`)

function tailSentence(event: EventDTO): string {
  const own = oneLine(event.description)
    .split(/(?<=[.!?])\s/)[0]
    ?.trim()

  if (own) return asSentence(own)

  const fee = event.cost_basis?.trim()

  return fee ? asSentence(fee) : 'Teilnahme auf Spendenbasis.'
}

function shareDetails(event: EventDTO): { label: string; value: string }[] {
  return [
    { label: event.is_past ? 'Termin (vorbei)' : 'Termin', value: eventWhen(event) || 'Termin folgt' },
    { label: 'Ort', value: eventPlace(event) },
  ]
}

interface EventMeta {
  title: string
  ogTitle: string
  description: string
  details: { label: string; value: string }[]
}

export function buildEventMeta(event: EventDTO): EventMeta {
  const name = eventName(event)
  const place = eventPlace(event)
  const day = formatDayMonthYear(event.event_date)
  const longDate = formatDateLong(event.event_date)

  const brand = name.toLowerCase().includes(site.siteName.toLowerCase()) ? '' : ` – ${site.siteName}`

  const elsewhere = place.toLowerCase() !== site.geo.locality.toLowerCase()
  const base = day ? `${name} am ${day}${elsewhere ? ` in ${place}` : ''}` : name
  const title = !elsewhere || `${base}${brand}`.length <= TITLE_LIMIT ? `${base}${brand}` : base

  return {
    title,
    ogTitle: longDate ? `${name} am ${longDate} in ${place}` : `${name} in ${place}`,
    description: truncate([eventWhenWhere(event), statusSentence(event), tailSentence(event)].map(asSentence).join(' ')),
    details: shareDetails(event),
  }
}

type Schema = Record<string, unknown>

const organizer = (siteUrl: URL): Schema => ({
  '@type': 'Organization',
  '@id': `${siteUrl.origin}/#organization`,
  name: site.siteName,
  url: siteUrl.origin,
})

const freeOffer = (url: string, availability = 'https://schema.org/InStock'): Schema => ({
  '@type': 'Offer',
  price: '0',
  priceCurrency: 'EUR',
  availability,
  url,
})

export function eventSeriesSchema(siteUrl: URL): Schema {
  const seriesUrl = new URL('/event', siteUrl).href

  return {
    '@context': 'https://schema.org',
    '@type': 'EventSeries',
    '@id': `${siteUrl.origin}/#series`,
    name: site.siteName,
    description:
      'Der Männerkreis trifft sich alle zwei bis vier Wochen im Raum Straubing in Niederbayern. Ein Treffen dauert zwei bis drei Stunden. Die Teilnahme ist auf Spendenbasis und setzt keine Vorerfahrung voraus.',
    url: seriesUrl,
    inLanguage: 'de-DE',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    audience: { '@type': 'Audience', audienceType: 'Männer' },
    location: {
      '@type': 'Place',
      name: site.siteName,
      address: {
        '@type': 'PostalAddress',
        addressLocality: site.geo.locality,
        addressRegion: site.geo.region,
        addressCountry: site.geo.country,
      },
    },
    organizer: organizer(siteUrl),
    offers: freeOffer(seriesUrl),
  }
}

export function breadcrumbSchema(siteUrl: URL, levels: [name: string, url: string][]): Schema {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [['Startseite', siteUrl.origin], ...levels].map(([name, item], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item,
    })),
  }
}

function localDateTime(day: string, time: string): string {
  return zonedTime(day, time)?.iso ?? eventDay(day)
}

function buildPlace(event: EventDTO): Record<string, unknown> {
  const hasCoordinates = event.latitude != null && event.longitude != null

  return {
    '@type': 'Place',
    name: event.location || site.siteName,
    address: {
      '@type': 'PostalAddress',
      ...(event.street ? { streetAddress: event.street } : {}),
      ...(event.postal_code ? { postalCode: event.postal_code } : {}),
      addressLocality: event.city || site.geo.locality,
      addressRegion: site.geo.region,
      addressCountry: site.geo.country,
    },
    ...(hasCoordinates ? { geo: { '@type': 'GeoCoordinates', latitude: event.latitude, longitude: event.longitude } } : {}),
  }
}

function capacity(event: EventDTO): Record<string, number> {
  const max = { maximumAttendeeCapacity: event.max_participants }

  if (event.is_past || event.is_full) return max

  return { ...max, remainingAttendeeCapacity: Math.max(0, event.available_spots) }
}

export function buildEventSchema(event: EventDTO, siteUrl: URL, meta: EventMeta = buildEventMeta(event)): Schema {
  const startDate = localDateTime(event.event_date, event.start_time)
  const endDate = event.end_time ? localDateTime(event.event_date, event.end_time) : undefined
  const url = new URL(`/event/${event.slug}`, siteUrl).href

  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    '@id': url,
    name: eventName(event),
    description: oneLine(event.description) || meta.description,
    startDate,
    ...(endDate ? { endDate } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    inLanguage: 'de-DE',
    isAccessibleForFree: true,
    location: buildPlace(event),
    image: [new URL(OG_DEFAULT_IMAGE, siteUrl).href],
    url,
    ...capacity(event),
    audience: { '@type': 'Audience', audienceType: 'Männer' },
    organizer: organizer(siteUrl),
    superEvent: {
      '@type': 'EventSeries',
      '@id': `${siteUrl.origin}/#series`,
      name: site.siteName,
      url: new URL('/event', siteUrl).href,
    },
    offers: {
      ...freeOffer(url, event.is_full || event.is_past ? 'https://schema.org/SoldOut' : undefined),
      validThrough: startDate,
    },
  }
}
