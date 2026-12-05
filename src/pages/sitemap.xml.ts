/** The sitemap index lives at /sitemap-index.xml; crawlers that guess /sitemap.xml are sent there. */
import type { APIRoute } from 'astro'

export const prerender = false

export const GET: APIRoute = ({ redirect }) => redirect('/sitemap-index.xml', 301)
