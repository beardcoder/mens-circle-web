import { raw } from 'hono/html'
import { currentPage } from '@lib/page'
import site from '@data/site.json'

/** The page's head: title, description, canonical URL, social cards, robots, icons, analytics and the JSON-LD. */
interface Props {
  title?: string
  description?: string
  ogType?: string
  /** Open Graph / social title. Falls back to `title` (then the site name). */
  ogTitle?: string
  /** A preview image in `public/images/`: like every `og-*.png` there, a 1200×630 PNG. */
  ogImage?: string
  ogImageAlt?: string
  /** Up to two labelled facts for `twitter:label1/data1` and `label2/data2`. */
  socialDetails?: { label: string; value: string }[]
  robots?: string
  /** Extra JSON-LD objects to embed (Article, FAQPage, Event, …). */
  schemas?: Record<string, unknown>[]
  /** ISO dates for an `ogType="article"` page. Emitted as `article:*` meta. */
  publishedTime?: string
  modifiedTime?: string
}

export type SeoProps = Props

/** The site's own JSON-LD: the business, Markus and the website, tied together by their `@id`s. */
const siteSchemas = (siteUrl: URL): Record<string, unknown>[] => {
  const sameAs = site.socialLinks.filter((l) => !['email', 'phone', 'whatsapp'].includes(l.type)).map((l) => l.value)
  // The Google business profile is also the business's map.
  const googleProfile = site.socialLinks.find((l) => l.type === 'google')?.value

  // One `@id` for Markus, referenced from the business below and from the Article
  // on his page, so the three mentions tie together.
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${siteUrl.origin}/#markus`,
    name: 'Markus Sommer',
    // What his own page says of him, nothing more.
    description: `Markus Sommer ist in Niederbayern geboren und leitet den von ihm gegründeten Männerkreis im Raum ${site.geo.locality}.`,
    jobTitle: 'Leiter des Männerkreises',
    knowsAbout: ['Männerkreis', 'Atemübungen', 'Körperwahrnehmung'],
    url: new URL('/warum-ich-den-maennerkreis-leite', siteUrl).href,
    image: new URL('/images/og-markus.png?v=13', siteUrl).href,
    worksFor: { '@id': `${siteUrl.origin}/#organization` },
  }

  const localBusiness = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${siteUrl.origin}/#organization`,
    name: site.siteName,
    description: site.description,
    url: siteUrl.origin,
    // An ImageObject, not a bare URL: Google prefers explicit logo dimensions.
    logo: {
      '@type': 'ImageObject',
      url: new URL('/images/logo-color.png', siteUrl).href,
      width: 512,
      height: 512,
    },
    image: new URL('/images/og-default.png?v=14', siteUrl).href,
    email: site.contactEmail,
    telephone: site.contactPhone,
    founder: { '@id': `${siteUrl.origin}/#markus` },
    address: {
      '@type': 'PostalAddress',
      addressLocality: site.geo.locality,
      addressRegion: site.geo.region,
      postalCode: site.geo.postalCode,
      addressCountry: site.geo.country,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: site.geo.lat,
      longitude: site.geo.lng,
    },
    // The circle, and the places a search names: the evenings are held in and around
    // Straubing (Landkreis Straubing-Bogen), for men from Niederbayern.
    areaServed: [
      {
        '@type': 'GeoCircle',
        geoMidpoint: {
          '@type': 'GeoCoordinates',
          latitude: site.geo.lat,
          longitude: site.geo.lng,
        },
        geoRadius: 50000,
      },
      { '@type': 'City', name: site.geo.locality },
      { '@type': 'AdministrativeArea', name: 'Landkreis Straubing-Bogen' },
      { '@type': 'AdministrativeArea', name: 'Niederbayern' },
    ],
    slogan: site.tagline,
    ...(googleProfile ? { hasMap: googleProfile } : {}),
    priceRange: '€',
    ...(sameAs.length ? { sameAs } : {}),
  }

  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${siteUrl.origin}/#website`,
    name: site.siteName,
    url: siteUrl.origin,
    description: site.description,
    inLanguage: 'de-DE',
    publisher: { '@id': `${siteUrl.origin}/#organization` },
  }

  return [localBusiness, person, website]
}

/** The title in the tab and in search: the page's own, else the site's name and tagline. */
const pageTitle = (title: string | undefined): string => title ?? `${site.siteName}${site.tagline ? ` – ${site.tagline}` : ''}`

/**
 * Umami, self-hosted: only in production with both values configured (a fork or
 * staging run without them sends nothing anywhere); the CSP admits the same origin.
 */
function Analytics() {
  const { analytics } = currentPage()

  if (!analytics) return null

  return (
    <>
      <link rel="preconnect" href={analytics.origin} crossorigin="" />
      <script async src={`${analytics.origin}/script.js`} data-website-id={analytics.websiteId} data-performance="true"></script>
    </>
  )
}

/** The `article:*` facts of an `ogType="article"` page. */
function ArticleMeta({ publishedTime, modifiedTime }: Pick<Props, 'publishedTime' | 'modifiedTime'>) {
  return (
    <>
      {publishedTime && <meta property="article:published_time" content={publishedTime} />}
      {modifiedTime && <meta property="article:modified_time" content={modifiedTime} />}
      <meta property="article:author" content="Markus Sommer" />
    </>
  )
}

/** A page's canonical URL, also where a page embeds the same string in structured data. */
export function canonicalUrl(site: URL, pathname: string): string {
  const normalised = pathname.replace(/(.)\/+$/, '$1')

  return new URL(normalised, site).href
}

export default function SeoHead({
  title,
  description = site.description,
  ogType = 'website',
  ogTitle,
  ogImage,
  ogImageAlt = `${site.siteName}. Einer redet. Die anderen hören zu.`,
  socialDetails = [],
  // `index, follow` alone leaves Google's preview limits at their defaults. The
  // max-* directives lift them, which is what allows a large image in Search.
  robots = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  schemas = [],
  publishedTime,
  modifiedTime,
}: Props) {
  const { url, site: siteUrl } = currentPage()

  // One spelling per page, shared with the pages' own structured data.
  const canonical = canonicalUrl(siteUrl, url.pathname)

  const fullTitle = pageTitle(title)
  const socialTitle = ogTitle ?? title ?? site.siteName
  // `?v=` busts the share caches (a week here, longer at the platforms) when an image is redrawn.
  const ogImageUrl = new URL(ogImage ?? '/images/og-default.png?v=14', siteUrl).href

  const cardDetails = socialDetails.slice(0, 2)

  const allSchemas = [...siteSchemas(siteUrl), ...schemas]

  return (
    <>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />

      <title>{fullTitle}</title>
      <meta name="title" content={fullTitle} />
      <meta name="description" content={description} />
      <meta name="author" content="Markus Sommer" />
      <link rel="canonical" href={canonical} />

      <link rel="alternate" hreflang="de" href={canonical} />
      <link rel="alternate" hreflang="x-default" href={canonical} />

      {/* The browser chrome follows the system; a pinned mode overrides both (ModeToggle). */}
      <meta name="theme-color" media="(prefers-color-scheme: light)" content={site.themeColor} />
      <meta name="theme-color" media="(prefers-color-scheme: dark)" content={site.themeColorDark} />
      <meta name="color-scheme" content="light dark" />
      <meta name="msapplication-TileColor" content={site.themeColor} />

      <Analytics />

      {/* Open Graph */}
      <meta property="og:type" content={ogType} />
      <meta property="og:url" content={canonical} />
      <meta property="og:title" content={socialTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={ogImageUrl} />
      {/* Legacy, and Facebook still reads it: some of its pipeline prefers the
          explicitly-secure URL over og:image when the two differ. Ours never do. */}
      <meta property="og:image:secure_url" content={ogImageUrl} />
      {/* Declared dimensions must match the file, or a summary_large_image card is downgraded to a small one. */}
      <meta property="og:image:type" content="image/png" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={ogImageAlt} />
      <meta property="og:locale" content="de_DE" />
      <meta property="og:site_name" content={site.siteName} />
      {ogType === 'article' && <ArticleMeta publishedTime={publishedTime} modifiedTime={modifiedTime} />}

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={canonical} />
      <meta name="twitter:title" content={socialTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImageUrl} />
      <meta name="twitter:image:alt" content={ogImageAlt} />
      {cardDetails.map((detail, index) => (
        <>
          <meta name={`twitter:label${index + 1}`} content={detail.label} />
          <meta name={`twitter:data${index + 1}`} content={detail.value} />
        </>
      ))}

      {/* Robots */}
      <meta name="robots" content={robots} />
      <meta name="googlebot" content={robots} />

      {/* Favicon */}
      <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
      <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
      <link rel="apple-touch-icon" sizes="180x180" href="/favicon-180x180.png" />
      <link rel="manifest" href="/manifest.webmanifest" />

      {/* Structured data; `<` escaped so no text can close the script element. */}
      {allSchemas.map((schema) => (
        <script type="application/ld+json">{raw(JSON.stringify(schema).replace(/</g, '\\u003c'))}</script>
      ))}
    </>
  )
}
