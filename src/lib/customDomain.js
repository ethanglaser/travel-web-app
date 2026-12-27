import { supabase } from './supabase'

// A blog can live at its own domain (blogs.custom_domain, e.g. globespinners.com).
// On the platform's own hosts nothing here applies. On any other host we look
// the domain up once at startup; if a blog claims it, that blog is shown at "/".

const PLATFORM_HOSTS = ['spin-the-globe.com', 'localhost', '127.0.0.1']

// The platform's public face, used for "Create your own on …" footers and for sending
// people from a blog's own domain to the editing pages.
export const PLATFORM_ORIGIN = 'https://www.spin-the-globe.com'
export const PLATFORM_DOMAIN = 'spin-the-globe.com'

export function normalizeHost(host) {
  return host.toLowerCase().replace(/^www\./, '')
}

export function isPlatformHost(host = window.location.hostname) {
  const h = normalizeHost(host)
  return PLATFORM_HOSTS.includes(h) || h.endsWith('.vercel.app')
}

// Slug of the blog served at this host, or null on the platform's own hosts.
// Set by resolveCustomDomainBlog() before the app renders.
let hostBlogSlug = null
export function getHostBlogSlug() { return hostBlogSlug }

export async function resolveCustomDomainBlog() {
  if (isPlatformHost()) return null
  const { data } = await supabase
    .from('blogs')
    .select('*')
    .eq('custom_domain', normalizeHost(window.location.hostname))
    .maybeSingle()
  hostBlogSlug = data?.slug ?? null
  return data ?? null
}

// Where a blog's home lives from the current host: "/" when we are on that
// blog's own domain, otherwise "/b/<slug>".
export function blogHome(slug) {
  return slug && slug === hostBlogSlug ? '/' : `/b/${slug}`
}
