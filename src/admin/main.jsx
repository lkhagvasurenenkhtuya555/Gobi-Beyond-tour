import React, { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './admin.css'
import { supabase, IMAGE_BUCKET } from '../lib/supabase.js'
import { siteTextFields } from '../content.js'

const statusLabels = { new: 'Шинэ', contacted: 'Холбогдсон', booked: 'Захиалсан', closed: 'Хаасан' }
const paymentLabels = { pending: 'Төлбөр хүлээгдэж буй', paid: 'Төлсөн', expired: 'Хугацаа дууссан' }
const routeMapLabels = { '': 'Байхгүй', gobi: 'Говь', khuvsgul: 'Хөвсгөл', central: 'Төв Монгол' }

const slugify = (text) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
const formatDate = (value) => new Date(value).toLocaleString('mn-MN', { dateStyle: 'medium', timeStyle: 'short' })

// ---------- Small building blocks ----------

function useToast() {
  const [toast, setToast] = useState(null)
  const show = useCallback((message, kind = 'ok') => {
    setToast({ message, kind, id: Date.now() })
  }, [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])
  const view = toast && <div className={`toast ${toast.kind}`} role="status">{toast.message}</div>
  return [show, view]
}

function Field({ label, hint, wide, children }) {
  return (
    <label className={`field ${wide ? 'wide' : ''}`}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

function TextInput({ value, onChange, ...props }) {
  return <input value={value ?? ''} onChange={(event) => onChange(event.target.value)} {...props}/>
}

function TextArea({ value, onChange, rows = 3, ...props }) {
  return <textarea rows={rows} value={value ?? ''} onChange={(event) => onChange(event.target.value)} {...props}/>
}

function ImageField({ label, value, onChange, folder, notify }) {
  const [uploading, setUploading] = useState(false)

  const upload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 8 * 1024 * 1024) { notify('Зураг 8 MB-аас бага байх ёстой.', 'error'); return }
    setUploading(true)
    const safeName = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-')
    const path = `${folder}/${Date.now()}-${safeName}`
    const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { cacheControl: '31536000', upsert: false })
    setUploading(false)
    if (error) { notify(`Зураг оруулж чадсангүй: ${error.message}`, 'error'); return }
    const { data } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path)
    onChange(data.publicUrl)
    notify('Зураг орлоо. Өөрчлөлтөө хадгалахаа мартуузай.')
  }

  return (
    <div className="field wide image-field">
      <span>{label}</span>
      <div className="image-row">
        <div className="image-preview">{value ? <img src={value} alt=""/> : <em>Зураггүй</em>}</div>
        <div className="image-controls">
          <input value={value ?? ''} onChange={(event) => onChange(event.target.value)} placeholder="/zurag.jpg эсвэл https://…"/>
          <div className="image-buttons">
            <label className="button secondary">
              {uploading ? 'Оруулж байна…' : 'Компьютерээс оруулах'}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={upload} disabled={uploading} hidden/>
            </label>
            {value && <button type="button" className="button ghost" onClick={() => onChange('')}>Арилгах</button>}
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------- Inquiries ----------

function InquiriesPanel({ notify, onCountChange }) {
  const [items, setItems] = useState(null)
  const [filter, setFilter] = useState('open')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('inquiries').select('*').order('created_at', { ascending: false })
    if (error) { notify(error.message, 'error'); return }
    setItems(data)
    onCountChange(data.filter((item) => item.status === 'new').length)
  }, [notify, onCountChange])

  useEffect(() => { load() }, [load])

  const patch = async (id, changes, message) => {
    const { error } = await supabase.from('inquiries').update(changes).eq('id', id)
    if (error) { notify(error.message, 'error'); return }
    setItems((current) => {
      const next = current.map((item) => (item.id === id ? { ...item, ...changes } : item))
      onCountChange(next.filter((item) => item.status === 'new').length)
      return next
    })
    if (message) notify(message)
  }

  const remove = async (item) => {
    if (!window.confirm(`${item.name}-ийн хүсэлтийг бүр мөсөн устгах уу?`)) return
    const { error } = await supabase.from('inquiries').delete().eq('id', item.id)
    if (error) { notify(error.message, 'error'); return }
    setItems((current) => current.filter((entry) => entry.id !== item.id))
    notify('Хүсэлт устлаа.')
  }

  if (!items) return <p className="muted">Ачаалж байна…</p>

  const shown = items.filter((item) => filter === 'all' || (filter === 'open' ? item.status !== 'closed' : item.status === filter))

  return (
    <section>
      <header className="panel-head">
        <div>
          <h1>Захиалгын хүсэлтүүд</h1>
          <p className="muted">Сайтын "Book your tour" формоос ирсэн захиалгууд. BYL-ээр урьдчилгаа төлөгдмөгц "Төлсөн" болно.</p>
        </div>
        <button className="button secondary" onClick={load}>Шинэчлэх</button>
      </header>
      <div className="chips">
        {[['open', 'Идэвхтэй'], ['new', 'Шинэ'], ['contacted', 'Холбогдсон'], ['booked', 'Захиалсан'], ['closed', 'Хаасан'], ['all', 'Бүгд']].map(([key, label]) => (
          <button key={key} className={filter === key ? 'chip active' : 'chip'} onClick={() => setFilter(key)}>
            {label} <b>{key === 'all' ? items.length : key === 'open' ? items.filter((item) => item.status !== 'closed').length : items.filter((item) => item.status === key).length}</b>
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="empty">Энд хүсэлт алга.</p>}
      <div className="inquiry-list">
        {shown.map((item) => (
          <article key={item.id} className={`card inquiry status-${item.status}`}>
            <div className="inquiry-top">
              <div>
                <h3>{item.name}</h3>
                <a href={`mailto:${item.email}`}>{item.email}</a>
              </div>
              <select value={item.status} onChange={(event) => patch(item.id, { status: event.target.value }, 'Төлөв шинэчлэгдлээ.')}>
                {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>
            <dl>
              <div><dt>Аялал</dt><dd>{item.tour || '—'}</dd></div>
              <div><dt>Хугацаа</dt><dd>{item.travel_date || '—'}</dd></div>
              <div><dt>Хүний тоо</dt><dd>{item.travelers ?? '—'}</dd></div>
              <div><dt>Ирсэн</dt><dd>{formatDate(item.created_at)}</dd></div>
              {item.payment_status && item.payment_status !== 'none' && (
                <div><dt>Урьдчилгаа</dt><dd className={`payment-${item.payment_status}`}>{paymentLabels[item.payment_status] || item.payment_status}{item.amount_mnt ? ` · ₮${item.amount_mnt.toLocaleString('en-US')}` : ''}{item.paid_at ? ` · ${formatDate(item.paid_at)}` : ''}</dd></div>
              )}
              {item.phone && <div><dt>Утас</dt><dd><a href={`tel:${item.phone}`}>{item.phone}</a></dd></div>}
            </dl>
            {item.message && <p className="inquiry-message">{item.message}</p>}
            <label className="field wide">
              <span>Дотоод тэмдэглэл (зөвхөн admin харна)</span>
              <textarea rows="2" defaultValue={item.admin_note} onBlur={(event) => event.target.value !== item.admin_note && patch(item.id, { admin_note: event.target.value }, 'Тэмдэглэл хадгалагдлаа.')}/>
            </label>
            <div className="card-actions">
              <a className="button secondary" href={`mailto:${item.email}?subject=${encodeURIComponent(`Your ${item.tour || 'Mongolia'} trip with Gobi & Beyond`)}`}>Имэйлээр хариулах</a>
              <button className="button danger-ghost" onClick={() => remove(item)}>Устгах</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

// ---------- Tours ----------

const emptyTour = {
  slug: '', title: '', region: '', description: '', duration: '', category: '', price: '', image: '',
  image_credit: '', image_credit_url: '', image_license: '', image_license_url: '',
  eyebrow: '', intro: '', itinerary_heading: '', photo_alt: '', route_map: null, sort_order: 0, published: false
}
const emptyDay = {
  day: '', location: '', title: '', description: '', gallery_caption: '', image: '', image_alt: '',
  photo_credit: '', photo_credit_url: '', photo_license: '', photo_license_url: ''
}

function ToursPanel({ notify }) {
  const [tours, setTours] = useState(null)
  const [selected, setSelected] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('tours').select('*').order('sort_order')
    if (error) { notify(error.message, 'error'); return }
    setTours(data)
    return data
  }, [notify])

  useEffect(() => { load() }, [load])

  if (!tours) return <p className="muted">Ачаалж байна…</p>

  if (selected) {
    return (
      <TourEditor
        key={selected.slug || 'new'}
        original={selected}
        notify={notify}
        onBack={() => setSelected(null)}
        onSaved={async (slug) => {
          const data = await load()
          const fresh = data?.find((tour) => tour.slug === slug)
          if (fresh) setSelected(fresh)
        }}
        onDeleted={async () => { setSelected(null); await load() }}
        nextOrder={Math.max(0, ...tours.map((tour) => tour.sort_order)) + 1}
      />
    )
  }

  return (
    <section>
      <header className="panel-head">
        <div>
          <h1>Аяллууд</h1>
          <p className="muted">Аяллын нэр, үнэ, зураг, өдрийн хөтөлбөрийг эндээс засна.</p>
        </div>
        <button className="button" onClick={() => setSelected({ ...emptyTour, sort_order: Math.max(0, ...tours.map((tour) => tour.sort_order)) + 1 })}>+ Шинэ аялал</button>
      </header>
      <div className="tour-cards">
        {tours.map((tour) => (
          <button key={tour.slug} className="card tour-card" onClick={() => setSelected(tour)}>
            <div className="tour-thumb">{tour.image ? <img src={tour.image} alt=""/> : null}</div>
            <div className="tour-card-body">
              <span className={tour.published ? 'pill live' : 'pill draft'}>{tour.published ? 'Сайтад харагдана' : 'Нуусан'}</span>
              <h3>{tour.title}</h3>
              <p>{tour.region} · {tour.duration} · <b>{tour.price}</b></p>
            </div>
          </button>
        ))}
      </div>
    </section>
  )
}

function TourEditor({ original, notify, onBack, onSaved, onDeleted }) {
  const isNew = !original.slug
  const [tour, setTour] = useState(original)
  const [days, setDays] = useState(null)
  const [removedDays, setRemovedDays] = useState([])
  const [saving, setSaving] = useState(false)
  const [openDay, setOpenDay] = useState(null)

  useEffect(() => {
    if (isNew) { setDays([]); return }
    supabase.from('tour_days').select('*').eq('tour_slug', original.slug).order('position').then(({ data, error }) => {
      if (error) notify(error.message, 'error')
      setDays(data || [])
    })
  }, [isNew, original.slug, notify])

  const set = (field) => (value) => setTour((current) => ({ ...current, [field]: value }))
  const setDay = (index, field) => (value) => setDays((current) => current.map((day, i) => (i === index ? { ...day, [field]: value } : day)))
  const moveDay = (index, step) => setDays((current) => {
    const next = [...current]
    const target = index + step
    if (target < 0 || target >= next.length) return current
    ;[next[index], next[target]] = [next[target], next[index]]
    return next
  })
  const removeDay = (index) => {
    const day = days[index]
    if (!window.confirm(`"${day.title || day.day || 'Энэ өдөр'}"-ийг устгах уу? (Хадгалах дарсны дараа устна)`)) return
    if (day.id) setRemovedDays((current) => [...current, day.id])
    setDays((current) => current.filter((_, i) => i !== index))
  }
  const addDay = () => {
    setDays((current) => [...current, { ...emptyDay, day: `Day ${current.length + 1}` }])
    setOpenDay(days.length)
  }

  const save = async () => {
    const slug = tour.slug || slugify(tour.title)
    if (!tour.title.trim()) { notify('Аяллын нэрийг бичнэ үү.', 'error'); return }
    if (!/^[a-z0-9-]{2,60}$/.test(slug)) { notify('Slug зөвхөн латин жижиг үсэг, тоо, зураас (-) агуулна.', 'error'); return }
    setSaving(true)
    const { slug: _ignored, updated_at: _updated, ...fields } = tour
    const row = { ...fields, slug, route_map: tour.route_map || null, updated_at: new Date().toISOString() }

    const tourResult = isNew
      ? await supabase.from('tours').insert(row)
      : await supabase.from('tours').update(row).eq('slug', original.slug)
    if (tourResult.error) { setSaving(false); notify(tourResult.error.message, 'error'); return }

    if (removedDays.length) {
      const { error } = await supabase.from('tour_days').delete().in('id', removedDays)
      if (error) { setSaving(false); notify(error.message, 'error'); return }
    }
    const dayRows = days.map(({ id, tour_slug: _t, ...day }, index) => ({ ...(id ? { id } : {}), ...day, tour_slug: slug, position: index + 1 }))
    const existing = dayRows.filter((day) => day.id)
    const added = dayRows.filter((day) => !day.id)
    if (existing.length) {
      const { error } = await supabase.from('tour_days').upsert(existing)
      if (error) { setSaving(false); notify(error.message, 'error'); return }
    }
    if (added.length) {
      const { error } = await supabase.from('tour_days').insert(added)
      if (error) { setSaving(false); notify(error.message, 'error'); return }
    }
    setSaving(false)
    setRemovedDays([])
    notify('Аялал хадгалагдлаа. Сайт дээр шууд харагдана.')
    onSaved(slug)
  }

  const remove = async () => {
    if (!window.confirm(`"${original.title}" аяллыг өдрийн хөтөлбөртэй нь бүр мөсөн устгах уу? Түр нуух бол "Сайтад харуулах"-ыг унтраагаарай.`)) return
    const { error } = await supabase.from('tours').delete().eq('slug', original.slug)
    if (error) { notify(error.message, 'error'); return }
    notify('Аялал устлаа.')
    onDeleted()
  }

  const folder = `tours/${tour.slug || slugify(tour.title) || 'new'}`

  return (
    <section>
      <header className="panel-head sticky">
        <div>
          <button className="back" onClick={onBack}>← Бүх аялал</button>
          <h1>{isNew ? 'Шинэ аялал' : tour.title || 'Аялал'}</h1>
        </div>
        <div className="head-actions">
          <label className="switch">
            <input type="checkbox" checked={tour.published} onChange={(event) => set('published')(event.target.checked)}/>
            <span>Сайтад харуулах</span>
          </label>
          <button className="button" onClick={save} disabled={saving || !days}>{saving ? 'Хадгалж байна…' : 'Хадгалах'}</button>
        </div>
      </header>

      <div className="card form-grid">
        <h2 className="wide">Үндсэн мэдээлэл</h2>
        <Field label="Аяллын нэр" wide><TextInput value={tour.title} onChange={set('title')} maxLength={120}/></Field>
        <Field label="Бүс нутаг" hint="Шүүлтүүрт ашиглагдана, жишээ нь Gobi"><TextInput value={tour.region} onChange={set('region')} maxLength={60}/></Field>
        <Field label="Төрөл" hint="Жишээ нь Desert adventure"><TextInput value={tour.category} onChange={set('category')} maxLength={60}/></Field>
        <Field label="Үргэлжлэх хугацаа" hint="Жишээ нь 8 days"><TextInput value={tour.duration} onChange={set('duration')} maxLength={30}/></Field>
        <Field label="Үнэ" hint="Жишээ нь $1,480"><TextInput value={tour.price} onChange={set('price')} maxLength={30}/></Field>
        <Field label="Картын товч тайлбар" wide><TextArea value={tour.description} onChange={set('description')} maxLength={600}/></Field>
        <ImageField label="Аяллын үндсэн зураг" value={tour.image} onChange={set('image')} folder={folder} notify={notify}/>
        <Field label="Зургийн тайлбар (alt)" wide><TextInput value={tour.photo_alt} onChange={set('photo_alt')} maxLength={200}/></Field>
        <Field label="Зургийн зохиогч"><TextInput value={tour.image_credit} onChange={set('image_credit')} maxLength={120}/></Field>
        <Field label="Зохиогчийн холбоос"><TextInput value={tour.image_credit_url} onChange={set('image_credit_url')} maxLength={500}/></Field>
        <Field label="Лиценз" hint="Жишээ нь CC BY 2.0"><TextInput value={tour.image_license} onChange={set('image_license')} maxLength={60}/></Field>
        <Field label="Лицензийн холбоос"><TextInput value={tour.image_license_url} onChange={set('image_license_url')} maxLength={500}/></Field>
      </div>

      <div className="card form-grid">
        <h2 className="wide">Дэлгэрэнгүй цонх</h2>
        <Field label="Жижиг гарчиг" hint="Жишээ нь 8-day small-group journey"><TextInput value={tour.eyebrow} onChange={set('eyebrow')} maxLength={80}/></Field>
        <Field label="Хөтөлбөрийн гарчиг" hint="Жишээ нь Eight days across Mongolia"><TextInput value={tour.itinerary_heading} onChange={set('itinerary_heading')} maxLength={120}/></Field>
        <Field label="Танилцуулга" wide><TextArea value={tour.intro} onChange={set('intro')} maxLength={800}/></Field>
        <Field label="Маршрутын газрын зураг" hint="Шинэ маршрутын зураг кодоор нэмэгдэнэ">
          <select value={tour.route_map || ''} onChange={(event) => set('route_map')(event.target.value || null)}>
            {Object.entries(routeMapLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>
        <Field label="Дараалал" hint="Бага тоо нь эхэнд гарна"><input type="number" value={tour.sort_order} onChange={(event) => set('sort_order')(Number(event.target.value))}/></Field>
        <Field label="Slug (URL нэр)" hint={isNew ? 'Хоосон бол нэрээс автоматаар үүснэ' : 'Латин жижиг үсэг, тоо, зураас'}>
          <TextInput value={tour.slug} onChange={(value) => set('slug')(value.toLowerCase())} placeholder={slugify(tour.title)} maxLength={60}/>
        </Field>
      </div>

      <div className="card">
        <div className="section-row">
          <h2>Өдрийн хөтөлбөр {days && <small>({days.length} өдөр)</small>}</h2>
          <button className="button secondary" onClick={addDay} disabled={!days}>+ Өдөр нэмэх</button>
        </div>
        {!days && <p className="muted">Ачаалж байна…</p>}
        {days && days.length === 0 && <p className="empty">Одоогоор өдөр алга. "+ Өдөр нэмэх" дарна уу.</p>}
        <div className="day-list">
          {days?.map((day, index) => (
            <div key={day.id || `new-${index}`} className={`day ${openDay === index ? 'open' : ''}`}>
              <div className="day-head">
                <button className="day-toggle" onClick={() => setOpenDay(openDay === index ? null : index)}>
                  <span className="day-thumb">{day.image ? <img src={day.image} alt=""/> : index + 1}</span>
                  <span><b>{day.day || `Өдөр ${index + 1}`}</b> · {day.location || 'Байршилгүй'}<small>{day.title}</small></span>
                </button>
                <div className="day-tools">
                  <button title="Дээш" onClick={() => moveDay(index, -1)} disabled={index === 0}>↑</button>
                  <button title="Доош" onClick={() => moveDay(index, 1)} disabled={index === days.length - 1}>↓</button>
                  <button title="Устгах" className="danger" onClick={() => removeDay(index)}>✕</button>
                </div>
              </div>
              {openDay === index && (
                <div className="form-grid day-form">
                  <Field label="Өдөр" hint="Жишээ нь Day 3"><TextInput value={day.day} onChange={setDay(index, 'day')} maxLength={30}/></Field>
                  <Field label="Байршил"><TextInput value={day.location} onChange={setDay(index, 'location')} maxLength={120}/></Field>
                  <Field label="Гарчиг" wide><TextInput value={day.title} onChange={setDay(index, 'title')} maxLength={160}/></Field>
                  <Field label="Тайлбар" wide><TextArea rows={4} value={day.description} onChange={setDay(index, 'description')} maxLength={1500}/></Field>
                  <ImageField label="Өдрийн зураг (заавал биш)" value={day.image} onChange={setDay(index, 'image')} folder={`${folder}/days`} notify={notify}/>
                  <Field label="Зургийн тайлбар (alt)" wide><TextInput value={day.image_alt} onChange={setDay(index, 'image_alt')} maxLength={200}/></Field>
                  <Field label="Gallery-д харагдах тайлбар" wide><TextInput value={day.gallery_caption} onChange={setDay(index, 'gallery_caption')} maxLength={400}/></Field>
                  <Field label="Зургийн зохиогч"><TextInput value={day.photo_credit} onChange={setDay(index, 'photo_credit')} maxLength={120}/></Field>
                  <Field label="Зохиогчийн холбоос"><TextInput value={day.photo_credit_url} onChange={setDay(index, 'photo_credit_url')} maxLength={500}/></Field>
                  <Field label="Лиценз"><TextInput value={day.photo_license} onChange={setDay(index, 'photo_license')} maxLength={60}/></Field>
                  <Field label="Лицензийн холбоос"><TextInput value={day.photo_license_url} onChange={setDay(index, 'photo_license_url')} maxLength={500}/></Field>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {!isNew && (
        <div className="danger-zone">
          <p>Аяллыг бүр мөсөн устгах. Түр нуух бол дээрх "Сайтад харуулах"-ыг унтраагаарай.</p>
          <button className="button danger" onClick={remove}>Аялал устгах</button>
        </div>
      )}
    </section>
  )
}

// ---------- FAQ ----------

function FaqPanel({ notify }) {
  const [items, setItems] = useState(null)
  const [removed, setRemoved] = useState([])
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('faqs').select('*').order('position')
    if (error) { notify(error.message, 'error'); return }
    setItems(data)
    setRemoved([])
  }, [notify])

  useEffect(() => { load() }, [load])

  const set = (index, field) => (value) => setItems((current) => current.map((item, i) => (i === index ? { ...item, [field]: value } : item)))
  const move = (index, step) => setItems((current) => {
    const next = [...current]
    const target = index + step
    if (target < 0 || target >= next.length) return current
    ;[next[index], next[target]] = [next[target], next[index]]
    return next
  })
  const remove = (index) => {
    if (!window.confirm('Энэ асуултыг устгах уу? (Хадгалах дарсны дараа устна)')) return
    const item = items[index]
    if (item.id) setRemoved((current) => [...current, item.id])
    setItems((current) => current.filter((_, i) => i !== index))
  }

  const save = async () => {
    if (items.some((item) => item.question.trim().length < 2)) { notify('Асуулт бүрийг бичнэ үү.', 'error'); return }
    setSaving(true)
    if (removed.length) {
      const { error } = await supabase.from('faqs').delete().in('id', removed)
      if (error) { setSaving(false); notify(error.message, 'error'); return }
    }
    const rows = items.map((item, index) => ({ ...item, position: index + 1 }))
    const existing = rows.filter((row) => row.id)
    const added = rows.filter((row) => !row.id).map(({ id: _id, ...row }) => row)
    const results = await Promise.all([
      existing.length ? supabase.from('faqs').upsert(existing) : { error: null },
      added.length ? supabase.from('faqs').insert(added) : { error: null }
    ])
    setSaving(false)
    const failed = results.find((result) => result.error)
    if (failed) { notify(failed.error.message, 'error'); return }
    notify('FAQ хадгалагдлаа.')
    load()
  }

  if (!items) return <p className="muted">Ачаалж байна…</p>

  return (
    <section>
      <header className="panel-head sticky">
        <div>
          <h1>FAQ</h1>
          <p className="muted">Асуултуудыг ангиллаар нь бүлэглэж харуулна.</p>
        </div>
        <div className="head-actions">
          <button className="button secondary" onClick={() => setItems((current) => [...current, { category: current.at(-1)?.category || 'Booking & payment', question: '', answer: '', published: true }])}>+ Асуулт нэмэх</button>
          <button className="button" onClick={save} disabled={saving}>{saving ? 'Хадгалж байна…' : 'Хадгалах'}</button>
        </div>
      </header>
      {items.length === 0 && <p className="empty">Асуулт алга.</p>}
      {items.map((item, index) => (
        <div key={item.id || `new-${index}`} className="card form-grid faq-card">
          <Field label="Ангилал"><TextInput value={item.category} onChange={set(index, 'category')} maxLength={80}/></Field>
          <div className="faq-tools">
            <label className="switch"><input type="checkbox" checked={item.published} onChange={(event) => set(index, 'published')(event.target.checked)}/><span>Харуулах</span></label>
            <button onClick={() => move(index, -1)} disabled={index === 0}>↑</button>
            <button onClick={() => move(index, 1)} disabled={index === items.length - 1}>↓</button>
            <button className="danger" onClick={() => remove(index)}>✕</button>
          </div>
          <Field label="Асуулт" wide><TextInput value={item.question} onChange={set(index, 'question')} maxLength={300}/></Field>
          <Field label="Хариулт" wide><TextArea value={item.answer} onChange={set(index, 'answer')} maxLength={2000}/></Field>
        </div>
      ))}
    </section>
  )
}

// ---------- Site text ----------

function SiteTextPanel({ notify }) {
  const [values, setValues] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    supabase.from('site_settings').select('key, value').then(({ data, error }) => {
      if (error) { notify(error.message, 'error'); return }
      const stored = Object.fromEntries(data.map(({ key, value }) => [key, value]))
      setValues(Object.fromEntries(siteTextFields.map((field) => [field.key, stored[field.key] ?? field.value])))
    })
  }, [notify])

  const save = async () => {
    setSaving(true)
    const { error } = await supabase.from('site_settings').upsert(Object.entries(values).map(([key, value]) => ({ key, value })))
    setSaving(false)
    if (error) { notify(error.message, 'error'); return }
    notify('Сайтын текст хадгалагдлаа.')
  }

  if (!values) return <p className="muted">Ачаалж байна…</p>

  const sections = [...new Set(siteTextFields.map((field) => field.section))]

  return (
    <section>
      <header className="panel-head sticky">
        <div>
          <h1>Сайтын текст</h1>
          <p className="muted">Нүүр хуудасны гарчиг, тайлбар, холбоо барих мэдээлэл.</p>
        </div>
        <button className="button" onClick={save} disabled={saving}>{saving ? 'Хадгалж байна…' : 'Хадгалах'}</button>
      </header>
      {sections.map((section) => (
        <div key={section} className="card form-grid">
          <h2 className="wide">{section}</h2>
          {siteTextFields.filter((field) => field.section === section).map((field) => (
            <Field key={field.key} label={field.label} wide={field.long}>
              {field.long
                ? <TextArea value={values[field.key]} onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))} maxLength={2000}/>
                : <TextInput value={values[field.key]} onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))} maxLength={2000}/>}
            </Field>
          ))}
        </div>
      ))}
    </section>
  )
}

// ---------- Sign in and shell ----------

function SignIn({ notify }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) notify('Имэйл эсвэл нууц үг буруу байна.', 'error')
  }

  return (
    <div className="signin">
      <form className="card signin-card" onSubmit={submit}>
        <img src="/gobi-beyond-logo-transparent.png" alt=""/>
        <h1>Admin нэвтрэх</h1>
        <Field label="Имэйл"><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username"/></Field>
        <Field label="Нууц үг"><input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password"/></Field>
        <button className="button" disabled={busy}>{busy ? 'Нэвтэрч байна…' : 'Нэвтрэх'}</button>
      </form>
    </div>
  )
}

const panels = [
  { key: 'inquiries', label: 'Хүсэлтүүд', icon: '✉' },
  { key: 'tours', label: 'Аяллууд', icon: '◆' },
  { key: 'faq', label: 'FAQ', icon: '?' },
  { key: 'text', label: 'Сайтын текст', icon: '¶' }
]

function AdminApp() {
  const [notify, toast] = useToast()
  const [session, setSession] = useState(undefined)
  const [isAdmin, setIsAdmin] = useState(null)
  const [panel, setPanel] = useState(() => window.location.hash.slice(1) || 'inquiries')
  const [newCount, setNewCount] = useState(0)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setIsAdmin(null); return }
    supabase.rpc('is_admin').then(({ data, error }) => setIsAdmin(!error && data === true))
  }, [session?.user?.id])

  useEffect(() => { window.location.hash = panel }, [panel])

  if (!supabase) return <div className="signin"><div className="card signin-card"><h1>Тохиргоо дутуу</h1><p>.env файлд VITE_SUPABASE_URL болон VITE_SUPABASE_PUBLISHABLE_KEY байх ёстой.</p></div></div>
  if (session === undefined) return <p className="muted center">Ачаалж байна…</p>
  if (!session) return <><SignIn notify={notify}/>{toast}</>
  if (isAdmin === null) return <p className="muted center">Эрх шалгаж байна…</p>
  if (!isAdmin) {
    return (
      <div className="signin">
        <div className="card signin-card">
          <h1>Admin эрхгүй байна</h1>
          <p>{session.user.email} бүртгэлд admin эрх олгогдоогүй байна.</p>
          <button className="button secondary" onClick={() => supabase.auth.signOut()}>Гарах</button>
        </div>
      </div>
    )
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <a className="brand" href="/" target="_blank" rel="noreferrer">
          <img src="/gobi-beyond-logo-transparent.png" alt=""/>
          <span>Gobi &amp; Beyond<small>Admin</small></span>
        </a>
        <nav>
          {panels.map((item) => (
            <button key={item.key} className={panel === item.key ? 'active' : ''} onClick={() => setPanel(item.key)}>
              <i>{item.icon}</i>{item.label}
              {item.key === 'inquiries' && newCount > 0 && <b className="badge">{newCount}</b>}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <a href="/" target="_blank" rel="noreferrer">Сайтыг нээх ↗</a>
          <span>{session.user.email}</span>
          <button onClick={() => supabase.auth.signOut()}>Гарах</button>
        </div>
      </aside>
      <main className="content">
        {panel === 'inquiries' && <InquiriesPanel notify={notify} onCountChange={setNewCount}/>}
        {panel === 'tours' && <ToursPanel notify={notify}/>}
        {panel === 'faq' && <FaqPanel notify={notify}/>}
        {panel === 'text' && <SiteTextPanel notify={notify}/>}
      </main>
      {toast}
    </div>
  )
}

createRoot(document.getElementById('root')).render(<AdminApp/>)
