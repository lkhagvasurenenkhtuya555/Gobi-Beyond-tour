// Build-time only: scripts/prerender.mjs uses this to turn the homepage into real HTML,
// so search engines and link previews see the content without running JavaScript.
import React from 'react'
import { renderToString } from 'react-dom/server'
import { App, tourPath } from './main.jsx'
import { tours, faqs, defaultSiteText } from './content.js'
import { loadSiteContent } from './lib/supabase.js'

// Prefer what the admin has published; fall back to the built-in content.
export async function loadContent() {
  try {
    const loaded = await loadSiteContent()
    if (loaded && loaded.tours.length) return loaded
  } catch { /* offline build: use the defaults */ }
  return { tours, faqs, siteText: defaultSiteText }
}

export const render = (content, path = '/') => renderToString(<App initialContent={content} path={path}/>)
export { tourPath }
