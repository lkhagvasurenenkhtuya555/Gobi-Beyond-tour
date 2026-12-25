// Creates a pending booking in `inquiries`, opens a BYL checkout for the deposit
// and returns its payment URL. Secrets: BYL_TOKEN, BYL_PROJECT_ID, SITE_URL.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const token = Deno.env.get('BYL_TOKEN')
  const projectId = Deno.env.get('BYL_PROJECT_ID')
  const siteUrl = (Deno.env.get('SITE_URL') || req.headers.get('origin') || '').replace(/\/$/, '')
  if (!token || !projectId || !siteUrl) return json({ error: 'Payments are not configured yet.' }, 503)

  let body: Record<string, unknown>
  try { body = await req.json() } catch { return json({ error: 'Invalid request.' }, 400) }

  const name = text(body.name, 120)
  const email = text(body.email, 200)
  const tourTitle = text(body.tour, 200)
  const travelDate = text(body.travel_date, 60)
  const message = text(body.message, 3000)
  const travelers = Math.floor(Number(body.travelers))

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Please enter your name and a valid email.' }, 400)
  if (!Number.isFinite(travelers) || travelers < 1 || travelers > 50) return json({ error: 'Travellers must be between 1 and 50.' }, 400)

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  const { data: tour } = await db.from('tours').select('slug, title').eq('title', tourTitle).eq('published', true).maybeSingle()
  if (!tour) return json({ error: 'Please choose a tour to pay a deposit.' }, 400)

  const { data: setting } = await db.from('site_settings').select('value').eq('key', 'deposit_per_traveller_mnt').maybeSingle()
  const deposit = Math.round(Number(setting?.value))
  if (!Number.isFinite(deposit) || deposit < 100) return json({ error: 'Payments are not configured yet.' }, 503)

  const { data: booking, error: insertError } = await db.from('inquiries').insert({
    name, email, tour: tour.title, travel_date: travelDate, travelers, message,
    status: 'new', payment_status: 'pending', amount_mnt: deposit * travelers
  }).select('id').single()
  if (insertError || !booking) return json({ error: 'Could not save your booking. Please try again.' }, 500)

  const response = await fetch(`https://byl.mn/api/v1/projects/${projectId}/checkouts`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_reference_id: booking.id,
      customer_email: email,
      phone_number_collection: true,
      success_url: `${siteUrl}/?payment=success#book`,
      cancel_url: `${siteUrl}/?payment=cancel#book`,
      items: [{
        price_data: { unit_amount: deposit, product_data: { name: `Deposit: ${tour.title}`.slice(0, 255), client_reference_id: tour.slug } },
        quantity: travelers
      }]
    })
  })
  const result = await response.json().catch(() => null)
  const checkout = result?.data
  if (!response.ok || !checkout?.url) {
    console.error('BYL checkout failed', response.status, result)
    await db.from('inquiries').update({ payment_status: 'none', admin_note: 'BYL checkout could not be created.' }).eq('id', booking.id)
    return json({ error: 'The payment page could not be opened. Please try again.' }, 502)
  }

  await db.from('inquiries').update({ byl_checkout_id: checkout.id }).eq('id', booking.id)
  return json({ url: checkout.url })
})
