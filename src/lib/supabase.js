import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = url && key ? createClient(url, key) : null

export const IMAGE_BUCKET = 'site-images'

// Database rows use snake_case; the site uses camelCase.
export const tourFromRow = (row, days = []) => ({
  slug: row.slug,
  region: row.region,
  title: row.title,
  description: row.description,
  duration: row.duration,
  category: row.category,
  price: row.price,
  image: row.image,
  imageCredit: row.image_credit,
  imageCreditUrl: row.image_credit_url,
  imageLicense: row.image_license,
  imageLicenseUrl: row.image_license_url,
  eyebrow: row.eyebrow,
  intro: row.intro,
  photoAlt: row.photo_alt,
  itineraryHeading: row.itinerary_heading,
  routeMap: row.route_map,
  itinerary: days.map(dayFromRow)
})

export const dayFromRow = (row) => ({
  id: row.id,
  day: row.day,
  location: row.location,
  title: row.title,
  description: row.description,
  galleryCaption: row.gallery_caption,
  image: row.image,
  imageAlt: row.image_alt,
  photoCredit: row.photo_credit,
  photoCreditUrl: row.photo_credit_url,
  photoLicense: row.photo_license,
  photoLicenseUrl: row.photo_license_url
})

// Loads everything the public site shows. Returns null if Supabase is unreachable,
// so the site can keep its built-in content.
export async function loadSiteContent() {
  if (!supabase) return null
  const [tours, days, faqs, settings] = await Promise.all([
    supabase.from('tours').select('*').eq('published', true).order('sort_order'),
    supabase.from('tour_days').select('*').order('position'),
    supabase.from('faqs').select('*').eq('published', true).order('position'),
    supabase.from('site_settings').select('key, value')
  ])
  if (tours.error || days.error || faqs.error || settings.error) return null
  return {
    tours: tours.data.map((row) => tourFromRow(row, days.data.filter((day) => day.tour_slug === row.slug))),
    faqs: faqs.data,
    siteText: Object.fromEntries(settings.data.map(({ key, value }) => [key, value]))
  }
}
