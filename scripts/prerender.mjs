// Runs after `vite build` (see package.json). It:
//  1. renders the homepage and every tour page (/tours/<slug>/) to real HTML,
//     so Google and link previews see the content without running JavaScript,
//  2. gives each page its own title, description, canonical, Open Graph and JSON-LD tags,
//  3. writes robots.txt and sitemap.xml.
// The site address comes from SITE_URL / VITE_SITE_URL, or Vercel's production domain.
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadEnv } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(root, 'dist')
const ssrDir = resolve(root, 'dist-ssr')

const env = { ...loadEnv('production', root, ''), ...process.env }
const vercelDomain = env.VERCEL_PROJECT_PRODUCTION_URL
const siteUrl = (env.SITE_URL || env.VITE_SITE_URL || (vercelDomain ? `https://${vercelDomain}` : '')).replace(/\/+$/, '')
if (!siteUrl) console.warn('[prerender] No SITE_URL / VITE_SITE_URL set: skipping canonical, og:url, og:image, JSON-LD and sitemap.')

const { render, loadContent, tourPath } = await import(pathToFileURL(resolve(ssrDir, 'entry-server.js')).href)
const content = await loadContent()
const template = await readFile(resolve(dist, 'index.html'), 'utf8')

const absolute = (path) => (/^https?:\/\//.test(path) ? path : `${siteUrl}${path.startsWith('/') ? '' : '/'}${path}`)
const escapeAttr = (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const escapeText = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
// JSON inside <script> must not be able to close the tag.
const safeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c')
const clip = (value, max = 158) => {
  const textValue = String(value || '').replace(/\s+/g, ' ').trim()
  return textValue.length <= max ? textValue : `${textValue.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}
const priceNumber = (price) => {
  const amount = Number.parseFloat(String(price || '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

const text = content.siteText || {}
const orgId = `${siteUrl}/#organization`

const agency = () => {
  const node = {
    '@type': 'TravelAgency',
    '@id': orgId,
    name: 'Gobi & Beyond',
    url: `${siteUrl}/`,
    logo: absolute('/gobi-beyond-logo.png'),
    image: absolute('/hero-mongolia.jpg'),
    description: 'Small-group and private tours across Mongolia with local guides.',
    areaServed: { '@type': 'Country', name: 'Mongolia' }
  }
  if (text.contact_email) node.email = text.contact_email
  if (text.contact_phone) node.telephone = text.contact_phone
  return node
}

const touristTrip = (tour) => {
  const url = `${siteUrl}${tourPath(tour.slug)}`
  const trip = {
    '@type': 'TouristTrip',
    '@id': `${url}#trip`,
    name: tour.title,
    description: tour.intro || tour.description,
    url,
    touristType: tour.category || undefined,
    image: tour.image ? absolute(tour.image) : undefined,
    provider: { '@id': orgId }
  }
  if (tour.itinerary?.length) {
    trip.itinerary = {
      '@type': 'ItemList',
      itemListElement: tour.itinerary.map((day, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item: { '@type': 'TouristAttraction', name: day.location || day.title, description: day.description }
      }))
    }
  }
  const amount = priceNumber(tour.price)
  if (amount) {
    trip.offers = {
      '@type': 'Offer',
      price: amount,
      priceCurrency: String(tour.price).includes('₮') ? 'MNT' : 'USD',
      url: `${url}#book`,
      availability: 'https://schema.org/InStock'
    }
  }
  return trip
}

const homeGraph = () => {
  const graph = [
    agency(),
    { '@type': 'WebSite', '@id': `${siteUrl}/#website`, url: `${siteUrl}/`, name: 'Gobi & Beyond', inLanguage: 'en', publisher: { '@id': orgId } },
    {
      '@type': 'ItemList',
      name: 'Mongolia tours',
      itemListElement: content.tours.map((tour, index) => ({ '@type': 'ListItem', position: index + 1, url: `${siteUrl}${tourPath(tour.slug)}`, name: tour.title }))
    }
  ]
  if (content.faqs?.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: content.faqs.map((faq) => ({ '@type': 'Question', name: faq.question, acceptedAnswer: { '@type': 'Answer', text: faq.answer } }))
    })
  }
  return graph
}

const tourGraph = (tour) => [
  agency(),
  touristTrip(tour),
  {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'Tours', item: `${siteUrl}/#tours` },
      { '@type': 'ListItem', position: 3, name: tour.title, item: `${siteUrl}${tourPath(tour.slug)}` }
    ]
  }
]

// Swap one tag's attribute/text in the template, failing loudly if the template changed.
const replaceOrFail = (html, pattern, replacement, what) => {
  const found = typeof pattern === 'string' ? html.includes(pattern) : pattern.test(html)
  // A function replacement stops "$&"-style sequences in the content from being interpreted.
  if (found) return html.replace(pattern, () => replacement)
  throw new Error(`[prerender] Could not find ${what} in dist/index.html`)
}

function buildPage({ path, title, description, image, imageAlt, ogType, graph }) {
  let html = template
  html = replaceOrFail(html, /<title>[\s\S]*?<\/title>/, `<title>${escapeText(title)}</title>`, '<title>')
  html = replaceOrFail(html, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escapeAttr(description)}" />`, 'meta description')
  html = replaceOrFail(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${escapeAttr(title)}" />`, 'og:title')
  html = replaceOrFail(html, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${escapeAttr(description)}" />`, 'og:description')
  html = replaceOrFail(html, /<meta property="og:type" content="[^"]*" \/>/, `<meta property="og:type" content="${ogType}" />`, 'og:type')
  html = replaceOrFail(html, /<meta property="og:image:alt" content="[^"]*" \/>/, `<meta property="og:image:alt" content="${escapeAttr(imageAlt)}" />`, 'og:image:alt')

  const headTags = []
  if (siteUrl) {
    headTags.push(
      `<link rel="canonical" href="${escapeAttr(siteUrl + path)}" />`,
      `<meta property="og:url" content="${escapeAttr(siteUrl + path)}" />`,
      `<meta property="og:image" content="${escapeAttr(absolute(image))}" />`,
      `<meta name="twitter:image" content="${escapeAttr(absolute(image))}" />`,
      `<script type="application/ld+json">${safeJson({ '@context': 'https://schema.org', '@graph': graph })}</script>`
    )
  }
  html = replaceOrFail(html, '<!--seo-head-->', headTags.join('\n    '), 'the <!--seo-head--> marker')
  html = replaceOrFail(
    html,
    '<div id="root"></div>',
    `<div id="root">${render(content, path)}</div>\n    <script id="site-content" type="application/json">${safeJson({ path, content })}</script>`,
    '<div id="root"></div>'
  )
  return html
}

const pages = [
  {
    path: '/',
    file: 'index.html',
    title: 'Gobi & Beyond — Mongolia Tours: Gobi Desert, Khuvsgul Lake & Nomadic Life',
    description: 'Small-group and private tours across Mongolia with local guides: the Gobi Desert, Lake Khuvsgul, Kharkhorin and stays with nomadic herding families. Day-by-day itineraries and prices.',
    image: '/hero-mongolia.jpg',
    imageAlt: 'Mongolian landscape',
    ogType: 'website',
    graph: homeGraph()
  },
  ...content.tours.map((tour) => ({
    path: tourPath(tour.slug),
    file: `tours/${tour.slug}/index.html`,
    title: `${tour.title} — ${tour.duration} Mongolia tour | Gobi & Beyond`,
    description: clip(`${tour.duration} · from ${tour.price}. ${tour.intro || tour.description}`),
    image: tour.image || '/hero-mongolia.jpg',
    imageAlt: tour.photoAlt || tour.title,
    ogType: 'article',
    graph: tourGraph(tour)
  }))
]

for (const page of pages) {
  const target = resolve(dist, page.file)
  await mkdir(dirname(target), { recursive: true })
  await writeFile(target, buildPage(page))
}

const robots = ['User-agent: *', 'Allow: /', 'Disallow: /admin/', '']
if (siteUrl) robots.push(`Sitemap: ${siteUrl}/sitemap.xml`, '')
await writeFile(resolve(dist, 'robots.txt'), robots.join('\n'))

if (siteUrl) {
  const today = new Date().toISOString().slice(0, 10)
  const urls = pages.map((page) => `  <url><loc>${siteUrl}${page.path}</loc><lastmod>${today}</lastmod><priority>${page.path === '/' ? '1.0' : '0.8'}</priority></url>`)
  await writeFile(resolve(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`)
}

await rm(ssrDir, { recursive: true, force: true })
console.log(`[prerender] ${pages.length} pages prerendered: ${pages.map((page) => page.path).join(', ')}${siteUrl ? ` (${siteUrl})` : ''}`)
