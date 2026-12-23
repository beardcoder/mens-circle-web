import { raw } from 'hono/html'

import site from '@data/site.json'
import { OG_DEFAULT_IMAGE } from '@lib/event-seo'
import { currentPage } from '@lib/page'

interface Props {
  title?: string
  description?: string
  ogType?: string
  ogTitle?: string
  ogImage?: string
  ogImageAlt?: string
  socialDetails?: { label: string; value: string }[]
  robots?: string
  schemas?: Record<string, unknown>[]
  publishedTime?: string
  modifiedTime?: string
}

export type SeoProps = Props

const siteSchemas = (siteUrl: URL): Record<string, unknown>[] => {
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${siteUrl.origin}/#markus`,
    name: 'Markus Sommer',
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
    logo: {
      '@type': 'ImageObject',
      url: new URL('/images/logo-color.png', siteUrl).href,
      width: 512,
      height: 512,
    },
    image: new URL(OG_DEFAULT_IMAGE, siteUrl).href,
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
    hasMap: site.googleProfile,
    priceRange: '€',
    sameAs: [site.googleProfile],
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

const pageTitle = (title: string | undefined): string => title ?? `${site.siteName}${site.tagline ? ` – ${site.tagline}` : ''}`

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

function ArticleMeta({ publishedTime, modifiedTime }: Pick<Props, 'publishedTime' | 'modifiedTime'>) {
  return (
    <>
      {publishedTime && <meta property="article:published_time" content={publishedTime} />}
      {modifiedTime && <meta property="article:modified_time" content={modifiedTime} />}
      <meta property="article:author" content="Markus Sommer" />
    </>
  )
}

export default function SeoHead({
  title,
  description = site.description,
  ogType = 'website',
  ogTitle,
  ogImage,
  ogImageAlt = `${site.siteName}. Einer redet. Die anderen hören zu.`,
  socialDetails = [],
  robots = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  schemas = [],
  publishedTime,
  modifiedTime,
}: Props) {
  const { url, site: siteUrl } = currentPage()

  const canonical = new URL(url.pathname, siteUrl).href
  const socialTitle = ogTitle ?? title ?? site.siteName
  const ogImageUrl = new URL(ogImage ?? OG_DEFAULT_IMAGE, siteUrl).href

  const cardDetails = socialDetails.slice(0, 2)

  const allSchemas = [...siteSchemas(siteUrl), ...schemas]

  return (
    <>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />

      <title>{pageTitle(title)}</title>
      <meta name="description" content={description} />
      <meta name="author" content="Markus Sommer" />
      <link rel="canonical" href={canonical} />

      <meta name="theme-color" media="(prefers-color-scheme: light)" content={site.themeColor} />
      <meta name="theme-color" media="(prefers-color-scheme: dark)" content={site.themeColorDark} />
      <meta name="color-scheme" content="light dark" />

      <Analytics />

      <meta property="og:type" content={ogType} />
      <meta property="og:url" content={canonical} />
      <meta property="og:title" content={socialTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={ogImageUrl} />
      <meta property="og:image:secure_url" content={ogImageUrl} />
      <meta property="og:image:type" content="image/png" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={ogImageAlt} />
      <meta property="og:locale" content="de_DE" />
      <meta property="og:site_name" content={site.siteName} />
      {ogType === 'article' && <ArticleMeta publishedTime={publishedTime} modifiedTime={modifiedTime} />}

      <meta name="twitter:card" content="summary_large_image" />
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

      <meta name="robots" content={robots} />

      <link rel="icon" href="/favicon.ico" sizes="32x32" />
      <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      <link rel="apple-touch-icon" sizes="180x180" href="/favicon-180x180.png" />
      <link rel="manifest" href="/manifest.webmanifest" />

      {allSchemas.map((schema) => (
        <script type="application/ld+json">{raw(JSON.stringify(schema).replace(/</g, '\\u003c'))}</script>
      ))}
    </>
  )
}
