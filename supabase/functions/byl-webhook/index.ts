// Receives BYL webhooks and marks a booking as paid on `checkout.completed`.
// Secret: BYL_WEBHOOK_SECRET (the endpoint's "Signing secret" in the BYL dashboard).
import { createClient } from 'npm:@supabase/supabase-js@2'

const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')

const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  const secret = Deno.env.get('BYL_WEBHOOK_SECRET')
  if (!secret) return new Response('Not configured', { status: 503 })

  const raw = await req.text()
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expected = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw)))
  if (!safeEqual(expected, req.headers.get('byl-signature') ?? '')) return new Response('Invalid signature', { status: 401 })

  let event: any
  try { event = JSON.parse(raw) } catch { return new Response('Invalid JSON', { status: 400 }) }
  if (event?.type !== 'checkout.completed') return new Response('Ignored', { status: 200 })

  const checkout = event.data?.object
  const bookingId = checkout?.client_reference_id
  if (!bookingId || !checkout?.id) return new Response('Ignored', { status: 200 })

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { error } = await db.from('inquiries')
    .update({
      payment_status: 'paid',
      status: 'booked',
      paid_at: new Date().toISOString(),
      phone: String(checkout.phone_number ?? '').slice(0, 40),
      amount_mnt: Math.round(Number(checkout.amount_total)) || undefined
    })
    .eq('id', bookingId)
    .eq('byl_checkout_id', checkout.id)
  if (error) { console.error('Could not mark booking paid', error); return new Response('Database error', { status: 500 }) }

  return new Response('ok', { status: 200 })
})
