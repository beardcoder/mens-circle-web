/** Share and search metadata for one event, and the pages' JSON-LD (embedded via SeoHead: the series, one meeting, breadcrumbs). */
import site from '@data/site.json'
import { type EventDTO, eventPlace } from '@features/events/event'
import { eventDay, formatDateLong, formatDayMonthYear, formatTimeRange, zonedTime } from '@lib/time'

/** Chat previews show more than a SERP's ~160 chars, so budget for the preview. */
const DESCRIPTION_LIMIT = 200
/** What a SERP shows of a <title>. */
const TITLE_LIMIT = 60

/** Strip inline HTML so a value is safe as plain text. */
export function stripHtml(value = ''): string {
  let previous: string
  let out = value

  do {
    previous = out
    out = out.replace(/<[^>]*>/g, '')
  } while (out !== previous)

  // ASCII whitespace only: a no-break space binds a dash to its word on purpose.
  return out.replace(/[ \t\r\n]+/g, ' ').trim()
}

/** Cut to `limit` on a word boundary. */
function truncate(text: string, limit = DESCRIPTION_LIMIT): string {
  if (text.length <= limit) return text

  const cut = text.slice(0, limit - 1)
  const space = cut.lastIndexOf(' ')
  const kept = space > limit / 2 ? cut.slice(0, space) : cut

  return `${kept.replace(/[\s.,;:–-]+$/, '')}…`
}

/** The event's own title, or the circle's name when it was left empty. */
export const eventName = (event: EventDTO): string => stripHtml(event.title) || site.siteName

/** "Freitag, 16. Oktober 2026, 19:00–21:30 Uhr", or empty without a date and time. */
const eventWhen = (event: EventDTO): string => [formatDateLong(event.event_date), formatTimeRange(event.start_time, event.end_time)].filter(Boolean).join(', ')

/** The single line answering "when and where" for a forwarded link. */
export const eventWhenWhere = (event: EventDTO): string => {
  const when = eventWhen(event)
  const place = eventPlace(event)

  return when ? `${when} in ${place}` : `Männerkreis in ${place}`
}

/** The seat situation, in the words the registration section uses. */
function statusSentence(event: EventDTO): string {
  if (event.is_past) return 'Dieser Abend hat bereits stattgefunden.'

  if (event.is_full) return 'Der Abend ist ausgebucht.'

  if (event.max_participants > 0 && event.available_spots > 0) {
    return `Noch ${event.available_spots} von ${event.max_participants} Plätzen frei.`
  }

  return 'Du kannst dich online anmelden und ohne Vorerfahrung teilnehmen.'
}

/** Terminate a fragment: the description parts are joined with a plain space,
 *  so a missing full stop would run two facts together. */
const asSentence = (text: string): string => (/[.!?…]$/.test(text) ? text : `${text}.`)

/** Closing clause: the event's own text, else its fee, else the evergreen line. */
function tailSentence(event: EventDTO): string {
  const own = stripHtml(event.description)
    .split(/(?<=[.!?])\s/)[0]
    ?.trim()

  if (own) return asSentence(own)

  const fee = event.cost_basis?.trim()

  return fee ? asSentence(fee) : 'Teilnahme auf Spendenbasis.'
}

/** Two facts a card can render as labelled fields (Slack and X both do). */
function shareDetails(event: EventDTO): { label: string; value: string }[] {
  return [
    { label: event.is_past ? 'Termin (vorbei)' : 'Termin', value: eventWhen(event) || 'Termin folgt' },
    { label: 'Ort', value: eventPlace(event) },
  ]
}

/** Optional admin-supplied image, added to the JSON-LD only. */
function adminImage(event: EventDTO, siteUrl: URL): string | null {
  const raw = event.image_url?.trim()

  if (!raw) return null

  try {
    const resolved = new URL(raw, siteUrl)

    return resolved.protocol === 'https:' || resolved.protocol === 'http:' ? resolved.href : null
  } catch {
    return null
  }
}

export interface EventMeta {
  title: string
  /** No SERP length pressure, so this carries the weekday and place too. */
  ogTitle: string
  /** Shared by `<meta name="description">`, `og:description` and the JSON-LD. */
  description: string
  image: string
  imageAlt: string
  /** Structured data only, never the share card. */
  extraImage: string | null
  /** Fields for `twitter:label1/data1` and `label2/data2`. */
  details: { label: string; value: string }[]
}

export function buildEventMeta(event: EventDTO, siteUrl: URL): EventMeta {
  const name = eventName(event)
  const place = eventPlace(event)
  const day = formatDayMonthYear(event.event_date)
  const longDate = formatDateLong(event.event_date)
  // One static 1200×630 poster for every event — SeoHead's default image.
  const image = new URL('/images/og-default.png?v=14', siteUrl).href

  // Only append the brand when the title does not already carry it — saying the
  // name twice eats the 60 chars a SERP shows.
  const brand = name.toLowerCase().includes(site.siteName.toLowerCase()) ? '' : ` – ${site.siteName}`

  // Held outside the home town, the place is what a local search asks for: it goes
  // into the title, and the brand stays only while both fit (WebSite names the site).
  const elsewhere = place.toLowerCase() !== site.geo.locality.toLowerCase()
  const base = day ? `${name} am ${day}${elsewhere ? ` in ${place}` : ''}` : name
  const title = !elsewhere || `${base}${brand}`.length <= TITLE_LIMIT ? `${base}${brand}` : base

  return {
    title,
    ogTitle: longDate ? `${name} am ${longDate} in ${place}` : `${name} in ${place}`,
    description: truncate([eventWhenWhere(event), statusSentence(event), tailSentence(event)].map(asSentence).join(' ')),
    image,
    imageAlt: site.siteName,
    extraImage: adminImage(event, siteUrl),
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

/** Meetings run on a donation basis, marked up as a free offer. */
const freeOffer = (url: string, availability = 'https://schema.org/InStock'): Schema => ({
  '@type': 'Offer',
  price: '0',
  priceCurrency: 'EUR',
  availability,
  url,
})

/** The recurring circle as one `EventSeries` entity under one site-level `@id` (`/#series`), emitted by both the home page and /event. */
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

/** Home, then each `[name, url]` level below it. */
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

/** An event day and "HH:MM" as a local ISO datetime with the Berlin offset; the day alone without a time. */
function localDateTime(day: string, time: string): string {
  return zonedTime(day, time)?.iso ?? eventDay(day)
}

/** Locality, region and country fall back to the circle's home town so the address is never half-stated; street and postal code are left out instead. */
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

/** Seat numbers, but only where the page states them: a past or full event shows no count, and sold-out is already carried by `offers.availability`. */
function capacity(event: EventDTO): Record<string, number> {
  if (event.max_participants <= 0) return {}

  const max = { maximumAttendeeCapacity: event.max_participants }

  if (event.is_past || event.is_full) return max

  return { ...max, remainingAttendeeCapacity: Math.max(0, event.available_spots) }
}

export function buildEventSchema(event: EventDTO, siteUrl: URL, meta: EventMeta = buildEventMeta(event, siteUrl)): Schema {
  const startDate = localDateTime(event.event_date, event.start_time)
  const endDate = event.end_time ? localDateTime(event.event_date, event.end_time) : undefined
  const url = new URL(`/event/${event.slug}`, siteUrl).href

  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    '@id': url,
    name: eventName(event),
    description: stripHtml(event.description) || meta.description,
    startDate,
    ...(endDate ? { endDate } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    inLanguage: 'de-DE',
    isAccessibleForFree: true,
    location: buildPlace(event),
    image: [meta.image, ...(meta.extraImage ? [meta.extraImage] : [])],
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
      // A past event cannot be booked either — "InStock" there gets the rich
      // result pulled.
      ...freeOffer(url, event.is_full || event.is_past ? 'https://schema.org/SoldOut' : undefined),
      // Registration closes when the event starts.
      validThrough: startDate,
    },
  }
}
