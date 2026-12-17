import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import { mongoliaOutline } from './mongoliaOutline.js'
import { tours as defaultTours, faqs as defaultFaqs, defaultSiteText, galleryPhotos } from './content.js'
import { supabase, loadSiteContent } from './lib/supabase.js'


function Icon({ name }) {
  const icons = {
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    list: <><path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></>,
    chevron: <><path d="m6 9 6 6 6-6"/></>
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>
}

// Map positions are projected from real longitude/latitude, so distances stay roughly true.
const projector = (westLon, northLat, margin = 46, scale = 1) => {
  const project = (lon, lat) => ({ x: margin + (lon - westLon) * 63 * scale, y: margin + (northLat - lat) * 90 * scale })
  project.toLonLat = (x, y) => [westLon + (x - margin) / (63 * scale), northLat - (y - margin) / (90 * scale)]
  return project
}

const outlinePath = (project) => mongoliaOutline
  .map(([lon, lat], index) => {
    const { x, y } = project(lon, lat)
    return `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
  })
  .join(' ') + ' Z'

// Small overview of the whole country, with the area shown in the main map outlined.
const insetProject = projector(87.7, 52.1, 0, 0.06)

function MongoliaInset({ route, project }) {
  const [west, north] = project.toLonLat(0, 0)
  const [east, south] = project.toLonLat(route.width, route.height)
  const a = insetProject(Math.max(west, 87.7), Math.min(north, 52.1))
  const b = insetProject(Math.min(east, 119.9), Math.max(south, 41.6))
  const capital = insetProject(106.92, 47.92)
  return (
    <g className="route-inset" transform={`translate(${route.inset.x} ${route.inset.y})`}>
      <rect className="route-inset-card" x="-8" y="-8" width="139" height="76" rx="9"/>
      <path className="route-inset-land" d={outlinePath(insetProject)}/>
      <rect className="route-inset-frame" x={a.x} y={a.y} width={b.x - a.x} height={b.y - a.y} rx="2"/>
      <circle className="route-inset-capital" cx={capital.x} cy={capital.y} r="1.8"/>
      <text x="61" y="64">MONGOLIA</text>
    </g>
  )
}

// A rider sitting between the humps of a Bactrian camel, drawn in a 48×40 box.
function CamelRiderGlyph() {
  return (
    <g>
      <path className="animal-legs camel" d="M12 28 L11 38 M16 28 L16 38 M30 28 L30 38 M34 27 L35 38 M8 24 L6 29"/>
      <path className="animal-body camel" d="M8 25 C8 19 11 15 15 15 C18 15 19 18 21 19 C22 15 25 13 28 15 C30 16 31 19 33 20 L36 19 C37 14 38 10 41 8 L45 9 L45 11 L42 12 C40 16 40 22 36 26 C34 28 30 29 26 29 L14 29 C10 29 8 28 8 25 Z"/>
      <path className="rider-saddle" d="M17 19.5 h8 v3 h-8 Z"/>
      <circle className="rider-head" cx="21.5" cy="5.5" r="2.8"/>
      <path className="rider-body" d="M21.5 9 L21 18 M21.3 11.5 L25.5 14.5 L28 13 M21 18 L19 23 L20.5 26"/>
    </g>
  )
}

// A rider on a Mongolian horse, drawn in the same 48×40 box.
function HorseRiderGlyph() {
  return (
    <g>
      <path className="animal-legs horse" d="M14 24 L12 38 M18 25 L19 38 M30 24 L29 38 M33 23 L35 38 M10 18 C6 20 6 26 7 31"/>
      <path className="animal-body horse" d="M10 20 C10 16 14 15 18 15 L30 15 C32 15 33 13 35 10 L38 5 L41 4 L44 8 L43 10 L40 9 L37 15 C36 18 35 22 33 24 L14 25 C11 25 10 23 10 20 Z"/>
      <path className="horse-mane" d="M35 10 L38 5 L36 4 Z"/>
      <path className="rider-saddle" d="M20 13.5 h7 v3 h-7 Z"/>
      <circle className="rider-head" cx="24" cy="3.2" r="2.6"/>
      <path className="rider-body" d="M24 6 L23.5 14 M23.8 8.5 L28 11 L34 9.5 M23.5 14 L22 19 L23.5 23"/>
    </g>
  )
}

const activityGlyphs = { camel: CamelRiderGlyph, horse: HorseRiderGlyph }

function ActivityIcon({ type }) {
  const Glyph = activityGlyphs[type]
  if (!Glyph) return <span aria-hidden="true">🥾</span>
  return <svg viewBox="0 0 48 40" aria-hidden="true"><Glyph/></svg>
}

const gobiPoint = projector(101.6, 48.4, 46, 0.85)
const khuvsgulPoint = projector(99.3, 51.4, 40)
const centralPoint = projector(101.5, 48.25, 40, 1.6)

const routeMaps = {
  gobi: {
    title: 'A loop by car through the Gobi',
    copy: 'We travel overland in a comfortable vehicle with a local driver. Most of the way crosses wide, mainly flat steppe and desert plains, with stops built in for walks, meals and photos.',
    project: gobiPoint,
    width: 440,
    height: 560,
    duration: 10,
    inset: { x: 300, y: 236 },
    neighbors: [{ x: 120, y: 553, text: 'CHINA' }],
    stops: [
      { name: 'Ulaanbaatar', day: 'Day 1 · Start & finish', ...gobiPoint(106.92, 47.92), label: 'top' },
      { name: 'Tsagaan Suvarga', day: 'Day 2', ...gobiPoint(105.78, 44.56), label: 'right' },
      { name: 'Yolyn Am', day: 'Day 3', ...gobiPoint(104.07, 43.49), label: 'bottom' },
      { name: 'Khongoryn Els', day: 'Day 4', ...gobiPoint(102.25, 43.78), label: 'bottom' },
      { name: 'Bayanzag', day: 'Day 5', ...gobiPoint(103.73, 44.14), label: 'right' },
      { name: 'Ongi Monastery', day: 'Day 6', ...gobiPoint(104.0, 45.34), label: 'right' },
      { name: 'Kharkhorin', day: 'Day 7', ...gobiPoint(102.83, 47.2), label: 'left' }
    ],
    activities: [
      { stop: 2, dx: 34, dy: -8, type: 'hike' },
      { stop: 3, dx: -24, dy: -34, type: 'camel' }
    ],
    tags: [{ x: 214, y: 70, width: 124, text: 'Day 8 · Steppe & horses' }],
    legend: [
      { kind: 'line', text: 'Driving route by car' },
      { kind: 'camel', text: 'Camel riding at Khongoryn Els' },
      { kind: 'hike', text: 'Hiking in Yolyn Am gorge' },
      { kind: 'flat', text: 'Mainly flat terrain' }
    ],
    scenery: (
      <>
        <text className="route-region" x="250" y="215">CENTRAL STEPPE</text>
        <text className="route-region" x="320" y="455">GOBI DESERT</text>
        <g className="route-mountains">
          <path d="M196 482 l14 -20 l12 16 l10 -13 l16 17"/>
          <path d="M252 488 l12 -16 l11 13 l9 -10 l13 13"/>
        </g>
        <g className="route-dunes">
          <path d="M58 458 q14 -8 28 0 t28 0 t28 0"/>
          <path d="M68 468 q14 -8 28 0 t28 0"/>
        </g>
      </>
    ),
    tint: { north: '#c9d3b4', south: '#e8cf9b' }
  },
  khuvsgul: {
    title: 'North to the lake by car',
    copy: 'We drive with a local driver on a mix of paved roads and country tracks, through open steppe, forested valleys and a few mountain passes. Riding and walking stops break up the longer days.',
    project: khuvsgulPoint,
    width: 600,
    height: 470,
    duration: 13,
    inset: { x: 456, y: 396 },
    neighbors: [{ x: 420, y: 92, text: 'RUSSIA' }],
    stops: [
      { name: 'Ulaanbaatar', day: 'Day 1 · Start & finish', ...khuvsgulPoint(106.92, 47.92), label: 'top' },
      { name: 'Amarbayasgalant', day: 'Day 2', ...khuvsgulPoint(105.08, 49.48), label: 'top' },
      { name: 'Uran Togoo', day: 'Day 3', ...khuvsgulPoint(102.73, 48.98), label: 'bottom' },
      { name: 'Mörön', day: 'Day 4', ...khuvsgulPoint(100.15, 49.63), label: 'bottom' },
      { name: 'Lake Khuvsgul', day: 'Days 5–7', ...khuvsgulPoint(100.16, 50.44), label: 'right' },
      { name: 'Terkhiin Tsagaan & Khorgo', day: 'Day 8', ...khuvsgulPoint(99.73, 48.17), label: 'right' },
      { name: 'Tsenkher', day: 'Day 9', ...khuvsgulPoint(101.55, 47.4), label: 'bottom' },
      { name: 'Kharkhorin', day: 'Day 10', ...khuvsgulPoint(102.83, 47.2), label: 'bottom' },
      { name: 'Elsen Tasarkhai', day: 'Day 11', ...khuvsgulPoint(103.7, 47.35), label: 'top' }
    ],
    activities: [
      { stop: 5, dx: -26, dy: 40, type: 'horse' },
      { stop: 8, dx: 36, dy: 34, type: 'camel' }
    ],
    tags: [],
    legend: [
      { kind: 'line', text: 'Driving route by car' },
      { kind: 'horse', text: 'Horse riding at Khorgo volcano' },
      { kind: 'camel', text: 'Camel riding at Elsen Tasarkhai' }
    ],
    scenery: (
      <>
        <ellipse className="route-lake" cx="114" cy="76" rx="14" ry="46" transform="rotate(12 114 76)"/>
        <text className="route-region" x="180" y="56">TAIGA</text>
        <text className="route-region" x="160" y="296">KHANGAI</text>
        <text className="route-region" x="380" y="300">CENTRAL STEPPE</text>
        <g className="route-trees">
          {[[150, 82], [172, 74], [196, 86], [160, 102], [184, 100], [206, 70]].map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y} l7 -15 l7 15 Z`}/>)}
        </g>
        <g className="route-mountains">
          <path d="M110 275 l14 -20 l12 16 l10 -13 l16 17"/>
          <path d="M180 280 l12 -16 l11 13 l9 -10 l13 13"/>
        </g>
        <g className="route-dunes">
          <path d="M392 458 q12 -7 24 0 t24 0 t24 0"/>
        </g>
      </>
    ),
    tint: { north: '#bfd0b0', south: '#e3d3ad' }
  },
  central: {
    title: 'A short loop through the heartland',
    copy: 'We drive with a local driver, mostly on paved roads across open, gently rolling steppe, with shorter country tracks into the Orkhon Valley. Distances between stops are short, so there is plenty of time on the ground.',
    project: centralPoint,
    width: 680,
    height: 300,
    duration: 9,
    inset: { x: 520, y: 210 },
    neighbors: [],
    stops: [
      { name: 'Ulaanbaatar', day: 'Day 1 & 6', ...centralPoint(106.92, 47.92), label: 'right' },
      { name: 'Hustai', day: 'Day 1', ...centralPoint(105.86, 47.68), label: 'bottom' },
      { name: 'Elsen Tasarkhai', day: 'Day 2', ...centralPoint(103.7, 47.35), label: 'bottom' },
      { name: 'Kharkhorin', day: 'Day 3', ...centralPoint(102.83, 47.2), label: 'top' },
      { name: 'Orkhon Valley', day: 'Days 4–5', ...centralPoint(101.96, 46.79), label: 'bottom' }
    ],
    activities: [
      { stop: 2, dx: -12, dy: -42, type: 'camel' },
      { stop: 4, dx: -38, dy: -38, type: 'horse' }
    ],
    tags: [],
    legend: [
      { kind: 'line', text: 'Driving route by car' },
      { kind: 'camel', text: 'Camel riding at Elsen Tasarkhai' },
      { kind: 'horse', text: 'Horse riding in the Orkhon Valley' },
      { kind: 'flat', text: 'Open, gently rolling steppe' }
    ],
    scenery: (
      <>
        <text className="route-region" x="400" y="262">CENTRAL STEPPE</text>
        <text className="route-region" x="80" y="125">KHANGAI</text>
        <g className="route-mountains">
          <path d="M40 168 l14 -20 l12 16 l10 -13 l16 17"/>
        </g>
        <g className="route-dunes">
          <path d="M298 166 q12 -7 24 0 t24 0"/>
        </g>
      </>
    ),
    tint: { north: '#c6d3b2', south: '#e6d7b4' }
  }
}

function buildRoutePath(stops) {
  const points = [...stops, stops[0]]
  let d = `M ${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    const cx = (a.x + b.x) / 2 - (b.y - a.y) * 0.14
    const cy = (a.y + b.y) / 2 + (b.x - a.x) * 0.14
    d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
  }
  return d
}

function RouteMap({ route }) {
  const { stops, width, height } = route
  const routePath = buildRoutePath(stops)
  const countryPath = outlinePath(route.project)
  const ref = useRef(null)
  const [run, setRun] = useState(0)
  const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    const node = ref.current
    if (!node || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setRun((count) => count + 1)
    }, { threshold: 0.4 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const labelProps = (stop) => {
    if (stop.label === 'top') return { x: stop.x, y: stop.y - 30, anchor: 'middle' }
    if (stop.label === 'bottom') return { x: stop.x, y: stop.y + 22, anchor: 'middle' }
    if (stop.label === 'left') return { x: stop.x - 14, y: stop.y - 4, anchor: 'end' }
    return { x: stop.x + 14, y: stop.y - 4, anchor: 'start' }
  }

  return (
    <section className="route-map" ref={ref} aria-labelledby="route-map-title">
      <div className="route-map-copy">
        <p className="dialog-eyebrow">The route</p>
        <h3 id="route-map-title">{route.title}</h3>
        <p>{route.copy}</p>
        <ul className="route-legend">
          {route.legend.map((item) => (
            <li key={item.text}>
              {item.kind === 'line' && <span className="legend-line"/>}
              {item.kind === 'flat' && <span className="legend-flat"/>}
              {!['line', 'flat'].includes(item.kind) && <span className="legend-badge"><ActivityIcon type={item.kind}/></span>}
              {item.text}
            </li>
          ))}
        </ul>
      </div>
      <figure className="route-map-figure">
        <svg key={run} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Route map: ${stops.map((stop) => stop.name).join(', ')} and back to ${stops[0].name}`}>
          <defs>
            <clipPath id="route-country"><path d={countryPath}/></clipPath>
            <radialGradient id="route-tint-south" cx="35%" cy="85%" r="65%">
              <stop offset="0%" stopColor={route.tint.south}/>
              <stop offset="100%" stopColor={route.tint.south} stopOpacity="0"/>
            </radialGradient>
            <radialGradient id="route-tint-north" cx="60%" cy="10%" r="60%">
              <stop offset="0%" stopColor={route.tint.north}/>
              <stop offset="100%" stopColor={route.tint.north} stopOpacity="0"/>
            </radialGradient>
          </defs>
          <rect className="route-neighbor" width={width} height={height} rx="18"/>
          {route.neighbors.map((neighbor) => (
            <text key={neighbor.text} className="route-neighbor-label" x={neighbor.x} y={neighbor.y}>{neighbor.text}</text>
          ))}
          <g clipPath="url(#route-country)">
            <rect width={width} height={height} fill="#f4ecda"/>
            <rect width={width} height={height} fill="url(#route-tint-north)"/>
            <rect width={width} height={height} fill="url(#route-tint-south)"/>
            {route.scenery}
          </g>
          <path className="route-border" d={countryPath}/>
          <MongoliaInset route={route} project={route.project}/>

          <g className="route-compass" transform={`translate(${width - 42} 46)`}>
            <circle r="17"/>
            <path d="M0 -11 L5 4 L0 1 L-5 4 Z"/>
            <text y="-21">N</text>
          </g>

          <path className="route-road" d={routePath}/>
          <path className="route-progress" d={routePath} pathLength="1" style={{ animationDuration: `${route.duration}s` }}/>

          {route.tags.map((tag) => (
            <g key={tag.text} className="route-day8" transform={`translate(${tag.x} ${tag.y})`}>
              <rect x={-tag.width / 2} y="-12" width={tag.width} height="24" rx="12"/>
              <text y="4">{tag.text}</text>
            </g>
          ))}

          {stops.map((stop) => {
            const label = labelProps(stop)
            return (
              <g key={stop.name} className="route-stop">
                <circle className="route-stop-ring" cx={stop.x} cy={stop.y} r="9"/>
                <circle className="route-stop-dot" cx={stop.x} cy={stop.y} r="4.5"/>
                <text className="route-stop-day" x={label.x} y={label.y} textAnchor={label.anchor}>{stop.day}</text>
                <text className="route-stop-name" x={label.x} y={label.y + 14} textAnchor={label.anchor}>{stop.name}</text>
              </g>
            )
          })}

          {route.activities.map((activity) => {
            const stop = stops[activity.stop]
            const Glyph = activityGlyphs[activity.type]
            return (
              <g key={activity.type} className="route-activity" transform={`translate(${stop.x + activity.dx} ${stop.y + activity.dy})`}>
                <circle r="18"/>
                {Glyph ? <g transform="translate(-13.2 -11.5) scale(0.55)"><Glyph/></g> : <text y="5">🥾</text>}
              </g>
            )
          })}

          {!reducedMotion && (
            <g className="route-car">
              <circle r="13"/>
              <path d="M-7 2 h14 v-3 l-3 -4 h-8 l-3 4 Z"/>
              <circle className="route-wheel" cx="-4" cy="3" r="2"/>
              <circle className="route-wheel" cx="4" cy="3" r="2"/>
              <animateMotion dur={`${route.duration}s`} fill="freeze" calcMode="linear" path={routePath}/>
            </g>
          )}
        </svg>
        <figcaption>Approximate route, not to scale. The final route may vary with season and road conditions.</figcaption>
      </figure>
    </section>
  )
}

// A top-level menu item whose related content drops down on hover or keyboard focus.
function NavMenu({ label, href, more, wide, alignRight, children }) {
  // Clicking inside the panel moves focus away so the panel closes after a choice.
  const close = () => document.activeElement instanceof HTMLElement && document.activeElement.blur()
  return (
    <div className="nav-item">
      <a className="nav-link magnetic" href={href} aria-haspopup="true">{label}<Icon name="chevron"/></a>
      <div className={`nav-panel ${wide ? 'wide' : ''} ${alignRight ? 'align-right' : ''}`} onClick={close}>
        {children}
        <a className="nav-panel-more" href={href}>{more} <Icon name="arrow"/></a>
      </div>
    </div>
  )
}

function Header({ text, tours, galleryStops, faqs, onOpenTour, onOpenPhoto }) {
  const promises = text.intro_promise.split('·').map((item) => item.trim()).filter(Boolean)
  return (
    <header className="header">
      <a className="brand" href="#" aria-label="Gobi and Beyond home">
        <span className="brand-emblem">
          <img src="/gobi-beyond-logo-transparent.png" alt=""/>
        </span>
        <span className="brand-copy"><strong>Gobi &amp; Beyond</strong><small>MONGOLIAN TOURS</small></span>
      </a>
      <nav className="nav">
        <a className="nav-link active magnetic" href="#">Home</a>
        <NavMenu label="Tours" href="#tours" more="See all tours" wide>
          <p className="nav-panel-kicker">Our journeys</p>
          {tours.map((tour) => (
            <button key={tour.slug} type="button" className="nav-row" onClick={() => onOpenTour(tour)}>
              <img src={tour.image} alt="" loading="lazy"/>
              <span><strong>{tour.title}</strong><small>{tour.duration} · From {tour.price}</small></span>
            </button>
          ))}
        </NavMenu>
        <NavMenu label="Gallery" href="#gallery" more="Open the gallery" wide>
          <p className="nav-panel-kicker">{text.gallery_kicker}</p>
          <div className="nav-thumbs">
            {galleryStops.slice(0, 6).map((stop) => (
              <button key={stop.id || stop.day} type="button" onClick={() => onOpenPhoto(galleryStops, stop)} aria-label={`View image: ${stop.imageAlt}`}>
                <img src={stop.image} alt="" loading="lazy"/>
              </button>
            ))}
          </div>
        </NavMenu>
        <NavMenu label="Destinations" href="#destinations" more="Explore destinations" wide>
          <p className="nav-panel-kicker">{text.dest_kicker}</p>
          {[1, 2, 3].map((n) => (
            <a key={n} className="nav-row" href="#destinations">
              {text[`dest_${n}_image`] && <img src={text[`dest_${n}_image`]} alt="" loading="lazy"/>}
              <span><strong>{text[`dest_${n}_title`]}</strong><small>{text[`dest_${n}_text`]}</small></span>
            </a>
          ))}
        </NavMenu>
        <NavMenu label="Our Story" href="#story" more="Read our story" alignRight>
          <p className="nav-panel-kicker">{text.intro_kicker}</p>
          <p className="nav-panel-text">{text.intro_heading} <em>{text.intro_heading_em}</em> {text.intro_heading_end}</p>
          <ul className="nav-promises">{promises.map((item) => <li key={item}>{item}</li>)}</ul>
        </NavMenu>
        <NavMenu label="FAQ" href="#faq" more="All questions" alignRight>
          <p className="nav-panel-kicker">{text.faq_kicker}</p>
          <ul className="nav-questions">
            {faqs.slice(0, 5).map((faq) => <li key={faq.id || faq.question}><a href="#faq">{faq.question}</a></li>)}
          </ul>
        </NavMenu>
      </nav>
      <a className="plan-button magnetic" href="#book">Book your tour <Icon name="arrow"/></a>
      <button className="menu-button" aria-label="Open menu"><Icon name="menu"/></button>
    </header>
  )
}

function Footer({ text }) {
  const promises = text.intro_promise.split('·').map((item) => item.trim()).filter(Boolean)
  return (
    <footer className="footer">
      <div className="footer-columns">
        <div className="footer-brand">
          <span className="brand-emblem"><img src="/gobi-beyond-logo-transparent.png" alt=""/></span>
          <strong>Gobi &amp; Beyond</strong>
          <p>{text.footer_about}</p>
        </div>
        <nav className="footer-links" aria-label="Footer">
          <h3>Explore</h3>
          <a href="#tours">Tours</a>
          <a href="#gallery">Gallery</a>
          <a href="#destinations">Destinations</a>
          <a href="#story">Our Story</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="footer-plan">
          <h3>{text.footer_plan_title}</h3>
          <p>{text.footer_plan_text}</p>
          {text.contact_email && <a className="footer-contact" href={`mailto:${text.contact_email}`}>{text.contact_email}</a>}
          {text.contact_phone && <a className="footer-contact" href={`tel:${text.contact_phone.replace(/\s/g, '')}`}>{text.contact_phone}</a>}
          <a className="footer-book" href="#book">Book your tour <Icon name="arrow"/></a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Gobi &amp; Beyond · Mongolian Tours</span>
        <span>{promises.join(' · ')}</span>
      </div>
    </footer>
  )
}

function PhotoCredit({ credit, creditUrl, license, licenseUrl, note }) {
  if (!credit) return null
  return (
    <p className="photo-credit">
      Photo: {creditUrl ? <a href={creditUrl} target="_blank" rel="noreferrer">{credit}</a> : credit}
      {license && <>{' · '}{licenseUrl ? <a href={licenseUrl} target="_blank" rel="noreferrer">{license}</a> : license}</>}
      {note && ` · ${note}`}
    </p>
  )
}

const emptyBooking = { name: '', email: '', tour: '', travel_date: '', travelers: '2', message: '' }

function BookingSection({ text, tours }) {
  const [form, setForm] = useState(emptyBooking)
  const [status, setStatus] = useState('idle')
  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    if (!supabase) { setStatus('error'); return }
    setStatus('sending')
    const { error } = await supabase.from('inquiries').insert({
      name: form.name.trim(),
      email: form.email.trim(),
      tour: form.tour,
      travel_date: form.travel_date.trim(),
      travelers: form.travelers ? Number(form.travelers) : null,
      message: form.message.trim()
    })
    if (error) { setStatus('error'); return }
    setStatus('sent')
    setForm(emptyBooking)
  }

  return (
    <section className="booking" id="book">
      <div className="booking-inner">
        <div className="booking-copy">
          <p className="section-kicker">{text.booking_kicker}</p>
          <h2>{text.booking_title} <em>{text.booking_title_em}</em></h2>
          <p>{text.booking_intro}</p>
          {(text.contact_email || text.contact_phone) && (
            <ul className="booking-contact">
              {text.contact_email && <li><span>Email</span><a href={`mailto:${text.contact_email}`}>{text.contact_email}</a></li>}
              {text.contact_phone && <li><span>Phone / WhatsApp</span><a href={`tel:${text.contact_phone.replace(/\s/g, '')}`}>{text.contact_phone}</a></li>}
            </ul>
          )}
        </div>
        {status === 'sent' ? (
          <div className="booking-done" role="status">
            <strong>Thank you — your request is on its way.</strong>
            <p>We’ll reply by email within one working day.</p>
            <button type="button" onClick={() => setStatus('idle')}>Send another request</button>
          </div>
        ) : (
          <form className="booking-form" onSubmit={submit}>
            <label>Your name<input required maxLength={120} value={form.name} onChange={update('name')} autoComplete="name"/></label>
            <label>Email<input required type="email" maxLength={200} value={form.email} onChange={update('email')} autoComplete="email"/></label>
            <label className="wide">Tour
              <select value={form.tour} onChange={update('tour')}>
                <option value="">Not sure yet</option>
                {tours.map((tour) => <option key={tour.slug}>{tour.title}</option>)}
              </select>
            </label>
            <label>Preferred dates<input maxLength={60} placeholder="e.g. mid-July 2027" value={form.travel_date} onChange={update('travel_date')}/></label>
            <label>Travellers<input type="number" min="1" max="50" value={form.travelers} onChange={update('travelers')}/></label>
            <label className="wide">Message<textarea rows="4" maxLength={3000} placeholder="Anything we should know — interests, pace, special requests…" value={form.message} onChange={update('message')}/></label>
            {status === 'error' && <p className="booking-error wide" role="alert">Sorry, the request could not be sent. Please try again in a moment.</p>}
            <button className="wide" type="submit" disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Book your tour'} <Icon name="arrow"/></button>
          </form>
        )}
      </div>
    </section>
  )
}

function App() {
  const [content, setContent] = useState({ tours: defaultTours, faqs: defaultFaqs, siteText: defaultSiteText })
  const { tours, faqs } = content
  const text = { ...defaultSiteText, ...content.siteText }

  const [query, setQuery] = useState('')
  const [duration, setDuration] = useState('all')
  const [destination, setDestination] = useState('all')
  const [tourType, setTourType] = useState('all')
  const [travelMonth, setTravelMonth] = useState('any')
  const [groupSize, setGroupSize] = useState('any')
  const [view, setView] = useState('grid')
  const [detailTour, setDetailTour] = useState(null)
  const [lightbox, setLightbox] = useState(null)
  const dialogRef = useRef(null)
  const detailsOpen = Boolean(detailTour)

  useEffect(() => {
    loadSiteContent().then((loaded) => { if (loaded && loaded.tours.length) setContent(loaded) }).catch(() => {})
  }, [])

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return

    const elements = document.querySelectorAll('.magnetic')
    const cleanups = []

    elements.forEach((element) => {
      const onMove = (event) => {
        const rect = element.getBoundingClientRect()
        const x = event.clientX - (rect.left + rect.width / 2)
        const y = event.clientY - (rect.top + rect.height / 2)
        const strength = element.classList.contains('nav-link') ? 0.22 : 0.14
        element.style.transform = `translate(${x * strength}px, ${y * strength}px)`
      }
      const onLeave = () => {
        element.style.transform = 'translate(0, 0)'
      }

      element.addEventListener('mousemove', onMove)
      element.addEventListener('mouseleave', onLeave)
      cleanups.push(() => {
        element.removeEventListener('mousemove', onMove)
        element.removeEventListener('mouseleave', onLeave)
      })
    })

    return () => cleanups.forEach((cleanup) => cleanup())
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (detailsOpen && !dialog.open) dialog.showModal()
    if (!detailsOpen && dialog.open) dialog.close()
  }, [detailsOpen])

  const openPhoto = (list, stop) => setLightbox({ list, index: list.indexOf(stop) })
  const showSiblingPhoto = (step) => {
    setLightbox((current) => current && { ...current, index: (current.index + step + current.list.length) % current.list.length })
  }
  const activePhoto = lightbox ? lightbox.list[lightbox.index] : null

  useEffect(() => {
    if (!lightbox) return

    const previousOverflow = document.body.style.overflow
    const onKeyDown = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); setLightbox(null) }
      if (event.key === 'ArrowRight') showSiblingPhoto(1)
      if (event.key === 'ArrowLeft') showSiblingPhoto(-1)
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [Boolean(lightbox)])

  const regions = [...new Set(tours.map((tour) => tour.region).filter(Boolean))]
  const filteredTours = tours.filter((tour) => {
    const matchesSearch = `${tour.title} ${tour.description} ${tour.region}`.toLowerCase().includes(query.toLowerCase())
    const days = Number.parseInt(tour.duration, 10)
    const matchesDuration = duration === 'all' || (duration === 'short' && days <= 3) || (duration === 'medium' && days >= 4 && days <= 7) || (duration === 'long' && days >= 8)
    const matchesDestination = destination === 'all' || tour.region === destination
    const matchesType = tourType === 'all' || tour.region === tourType || tour.category === tourType
    return matchesSearch && matchesDuration && matchesDestination && matchesType
  })

  const resetFilters = () => {
    setQuery('')
    setDuration('all')
    setDestination('all')
    setTourType('all')
    setTravelMonth('any')
    setGroupSize('any')
  }

  const galleryTour = tours.find((tour) => tour.slug === text.gallery_tour) || tours[0]
  const galleryStops = [...(galleryTour?.itinerary || []).filter((stop) => stop.image), ...galleryPhotos]
  const shownTour = detailTour || tours[0]
  const shownPhotos = (shownTour?.itinerary || []).filter((stop) => stop.image)
  const promises = text.intro_promise.split('·').map((item) => item.trim()).filter(Boolean)
  const faqGroups = faqs.reduce((groups, faq) => {
    const key = faq.category || 'General'
    ;(groups[key] ||= []).push(faq)
    return groups
  }, {})

  const lightboxView = activePhoto && (
    <div className="photo-lightbox" role="dialog" aria-modal="true" aria-label={`Photo of ${activePhoto.location}`} onClick={() => setLightbox(null)}>
      <button className="photo-lightbox-close" type="button" aria-label="Close photo">×</button>
      <button className="photo-lightbox-nav prev" type="button" aria-label="Previous photo" onClick={(event) => { event.stopPropagation(); showSiblingPhoto(-1) }}><Icon name="arrow"/></button>
      <figure className="photo-lightbox-stage" onClick={(event) => event.stopPropagation()}>
        <img className="photo-lightbox-backdrop" src={activePhoto.image} alt="" aria-hidden="true"/>
        <img key={activePhoto.image} className="photo-lightbox-main" src={activePhoto.image} alt={activePhoto.imageAlt}/>
        <figcaption>
          <span>{activePhoto.day} · {activePhoto.location}</span>
          <strong>{activePhoto.title}</strong>
          <p>{activePhoto.galleryCaption || activePhoto.description}</p>
        </figcaption>
      </figure>
      <button className="photo-lightbox-nav next" type="button" aria-label="Next photo" onClick={(event) => { event.stopPropagation(); showSiblingPhoto(1) }}><Icon name="arrow"/></button>
      <p className="photo-lightbox-count">{lightbox.index + 1} / {lightbox.list.length} <span>· ← → to browse · Esc to close</span></p>
    </div>
  )

  return (
    <>
      <Header text={text} tours={tours} galleryStops={galleryStops} faqs={faqs} onOpenTour={setDetailTour} onOpenPhoto={openPhoto}/>
      <main>
        <section className="hero">
          <div className="hero-shade"/>
          <div className="hero-content">
            <p className="eyebrow">{text.hero_eyebrow}</p>
            <h1>{text.hero_title}<br/><em>{text.hero_title_em}</em> {text.hero_title_end}</h1>
            <p className="hero-lead">{text.hero_lead}</p>
            <a className="hero-cta" href="#tours">{text.hero_cta} <Icon name="arrow"/></a>
          </div>
          <div className="hero-label">
            <span>51° 29' N</span><span>101° 12' E</span>
          </div>
        </section>

        <section className="intro" id="story">
          <div className="intro-inner">
            <p className="section-kicker">{text.intro_kicker}</p>
            <h2>{text.intro_heading} <em>{text.intro_heading_em}</em> {text.intro_heading_end}</h2>
            <p className="intro-promise">
              {promises.map((item, index) => <React.Fragment key={item}>{index > 0 && <span>·</span>}{item}</React.Fragment>)}
            </p>
          </div>
        </section>

        <section className="tours" id="tours">
          <div className="tour-browser">
            <div className="catalog-toolbar">
              <label className="catalog-search">
                <Icon name="search"/>
                <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search tours, destinations..." aria-label="Search tours and destinations"/>
              </label>
              <div className="view-toggle" aria-label="Tour view">
                <button className={view === 'grid' ? 'selected' : ''} onClick={() => setView('grid')} aria-label="Grid view"><Icon name="grid"/></button>
                <button className={view === 'list' ? 'selected' : ''} onClick={() => setView('list')} aria-label="List view"><Icon name="list"/></button>
              </div>
            </div>

            <div className="tour-catalog-layout">
              <aside className="tour-filters">
                <div className="filter-heading"><h3>Filter tours</h3><button onClick={resetFilters}>Reset</button></div>
                <div className="filter-group">
                  <label htmlFor="filter-duration">Duration</label>
                  <select id="filter-duration" value={duration} onChange={(event) => setDuration(event.target.value)}>
                    <option value="all">Any length</option><option value="short">1–3 days</option><option value="medium">4–7 days</option><option value="long">8+ days</option>
                  </select>
                </div>
                <div className="filter-group">
                  <label htmlFor="filter-destination">Destination</label>
                  <select id="filter-destination" value={destination} onChange={(event) => setDestination(event.target.value)}>
                    <option value="all">All destinations</option>
                    {regions.map((region) => <option key={region}>{region}</option>)}
                  </select>
                </div>
                <div className="filter-group">
                  <label htmlFor="filter-type">Tour type / Region</label>
                  <select id="filter-type" value={tourType} onChange={(event) => setTourType(event.target.value)}>
                    <option value="all">All tour types</option><option>Gobi</option><option>Central Mongolia</option><option>Khuvsgul</option><option>Horse trekking</option><option>Nomadic culture</option><option>Winter tour</option><option>Family tour</option><option>Buddhist tour</option><option>Christianity tour</option>
                  </select>
                </div>
                <details className="more-filters">
                  <summary>More filters</summary>
                  <div className="filter-group">
                    <label htmlFor="filter-month">Travel month</label>
                    <select id="filter-month" value={travelMonth} onChange={(event) => setTravelMonth(event.target.value)}>
                      <option value="any">Any month</option><option>January</option><option>February</option><option>March</option><option>April</option><option>May</option><option>June</option><option>July</option><option>August</option><option>September</option><option>October</option><option>November</option><option>December</option>
                    </select>
                  </div>
                  <div className="filter-group">
                    <label htmlFor="filter-group-size">Group size</label>
                    <select id="filter-group-size" value={groupSize} onChange={(event) => setGroupSize(event.target.value)}>
                      <option value="any">Any group size</option><option>1 traveler</option><option>2–4 travelers</option><option>5–8 travelers</option><option>9+ travelers</option>
                    </select>
                  </div>
                </details>
              </aside>

              <div className="tour-results">
                <div className="results-heading">
                  <p><strong>{filteredTours.length}</strong> {filteredTours.length === 1 ? 'tour' : 'tours'} found</p>
                  <span>Small groups · Local guides · Comfortable stays</span>
                </div>
                {filteredTours.length ? (
                  <div className={`tour-grid ${view === 'list' ? 'list-view' : ''}`}>
                    {filteredTours.map((tour) => (
                      <article className="tour-card" key={tour.slug}>
                        <div className="tour-image">
                          <img src={tour.image} alt={tour.title} loading="lazy"/>
                          <span>{tour.region}</span>
                          <span className="tour-duration">{tour.duration}</span>
                        </div>
                        <div className="tour-body">
                          <h3>{tour.title}</h3>
                          <p>{tour.description}</p>
                          <PhotoCredit credit={tour.imageCredit} creditUrl={tour.imageCreditUrl} license={tour.imageLicense} licenseUrl={tour.imageLicenseUrl} note="cropped"/>
                          <div className="tour-meta">
                            <span><Icon name="clock"/>{tour.duration}</span>
                            <span><Icon name="users"/>Small group</span>
                          </div>
                          <div className="tour-footer"><span>From</span><strong>{tour.price}</strong><button onClick={() => setDetailTour(tour)} aria-label={`View ${tour.duration} itinerary for ${tour.title}`}><Icon name="arrow"/></button></div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : <p className="no-results">No tours match these filters. Try changing your search.</p>}
              </div>
            </div>
          </div>
        </section>

        {galleryStops.length > 0 && (
          <section className="gallery" id="gallery">
            <div className="gallery-inner">
              <div className="gallery-heading">
                <p className="section-kicker">{text.gallery_kicker}</p>
                <h2>{text.gallery_title} <em>{text.gallery_title_em}</em></h2>
                <p>{text.gallery_intro}</p>
              </div>
              <div className="gallery-grid">
                {galleryStops.map((stop) => (
                  <article className="gallery-card" key={stop.id || stop.day}>
                    <button className="gallery-image" type="button" onClick={() => openPhoto(galleryStops, stop)} aria-label={`View image: ${stop.imageAlt}`}>
                      <img src={stop.image} alt={stop.imageAlt} loading="lazy"/>
                      <span>{stop.day}</span>
                    </button>
                    <div className="gallery-card-copy">
                      <p className="gallery-location">{stop.location}</p>
                      <h3>{stop.title}</h3>
                      <p>{stop.galleryCaption}</p>
                      <PhotoCredit credit={stop.photoCredit} creditUrl={stop.photoCreditUrl} license={stop.photoLicense} licenseUrl={stop.photoLicenseUrl} note="cropped for display"/>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="destinations" id="destinations">
          <div className="destinations-heading">
            <p className="section-kicker">{text.dest_kicker}</p>
            <h2>{text.dest_title} <em>{text.dest_title_em}</em></h2>
          </div>
          <div className="destination-grid">
            {[1, 2, 3].map((n) => (
              <div className="destination" key={n}>
                {text[`dest_${n}_image`] && <img src={text[`dest_${n}_image`]} alt="" loading="lazy"/>}
                <div className="destination-copy"><span>0{n}</span><h3>{text[`dest_${n}_title`]}</h3><p>{text[`dest_${n}_text`]}</p></div>
              </div>
            ))}
          </div>
        </section>

        <BookingSection text={text} tours={tours}/>

        {faqs.length > 0 && (
          <section className="faq" id="faq">
            <div className="faq-inner">
              <div className="faq-heading">
                <p className="section-kicker">{text.faq_kicker}</p>
                <h2>{text.faq_title} <em>{text.faq_title_em}</em></h2>
                <p>{text.faq_intro}</p>
              </div>
              {Object.entries(faqGroups).map(([category, items], groupIndex) => (
                <div className="faq-group" key={category}>
                  <h3>{category}</h3>
                  {items.map((faq, index) => (
                    <details className="faq-item" key={faq.id || faq.question} open={groupIndex === 0 && index === 0}>
                      <summary>{faq.question}</summary>
                      <p>{faq.answer}</p>
                    </details>
                  ))}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer text={text}/>
      {shownTour && (
        <dialog ref={dialogRef} className="tour-dialog" aria-labelledby="tour-dialog-title" onClose={() => setDetailTour(null)}>
          <div className="dialog-top">
            <div>
              {shownTour.eyebrow && <p className="dialog-eyebrow">{shownTour.eyebrow}</p>}
              <h2 id="tour-dialog-title">{shownTour.title}</h2>
              <p>{shownTour.intro || shownTour.description}</p>
            </div>
            <button className="dialog-close" onClick={() => setDetailTour(null)} aria-label="Close itinerary">×</button>
          </div>
          <figure className="dialog-photo">
            <img src={shownTour.image} alt={shownTour.photoAlt || shownTour.title}/>
            {shownTour.imageCredit && (
              <figcaption>
                Photo: {shownTour.imageCreditUrl ? <a href={shownTour.imageCreditUrl} target="_blank" rel="noreferrer">{shownTour.imageCredit}</a> : shownTour.imageCredit}
                {shownTour.imageLicense && <>{' · '}<a href={shownTour.imageLicenseUrl} target="_blank" rel="noreferrer">{shownTour.imageLicense}</a></>}
                {' · cropped'}
              </figcaption>
            )}
          </figure>
          {shownTour.routeMap && routeMaps[shownTour.routeMap] && <RouteMap key={shownTour.slug} route={routeMaps[shownTour.routeMap]}/>}
          <div className="dialog-content">
            <div className="itinerary-list">
              <div className="itinerary-heading"><p className="dialog-eyebrow">A suggested route</p><h3>{shownTour.itineraryHeading || 'Day by day'}</h3></div>
              {shownTour.itinerary.map((stop) => (
                <article className={`itinerary-day ${stop.image ? '' : 'no-photo'}`} key={stop.id || stop.day}>
                  {stop.image && (
                    <button className="itinerary-photo" type="button" onClick={() => openPhoto(shownPhotos, stop)} aria-label={`View image: ${stop.imageAlt}`}>
                      <img src={stop.image} alt={stop.imageAlt} loading="lazy"/>
                    </button>
                  )}
                  <div className="itinerary-copy">
                    <span>{stop.day} · {stop.location}</span>
                    <h4>{stop.title}</h4>
                    <p>{stop.description}</p>
                    <PhotoCredit credit={stop.photoCredit} creditUrl={stop.photoCreditUrl} license={stop.photoLicense} licenseUrl={stop.photoLicenseUrl} note="cropped for display"/>
                  </div>
                </article>
              ))}
              <p className="itinerary-note">Sample itinerary. The final route may vary with season and local conditions.</p>
            </div>
            <aside className="dialog-summary">
              <span>Duration</span><strong>{shownTour.duration}</strong>
              <span>Starting from</span><strong>{shownTour.price}</strong>
              <span>Travel style</span><strong>Small group</strong>
              <a className="dialog-book" href="#book" onClick={() => setDetailTour(null)}>Book this tour</a>
            </aside>
          </div>
          {detailsOpen && lightboxView}
        </dialog>
      )}
      {!detailsOpen && lightboxView}
    </>
  )
}

createRoot(document.getElementById('root')).render(<App />)
