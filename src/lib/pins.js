import { supabase } from './supabase'

const PIN_SELECT = '*, trips!inner(status, user_id, blog_id), posts(id, title)'

// trips!inner is required here, not just trips(...) — PostgREST only lets an
// embedded-resource filter restrict the parent rows with an inner join; with a
// plain left join the filter only blanks out the embed, so every user's
// locations would still come back (this was the bug behind "my friend's map
// showed my pins").

// Visited pins for one blog, which every member shares.
async function fetchBlogRows(blogIds) {
  if (blogIds.length === 0) return []
  const { data, error } = await supabase
    .from('locations')
    .select(PIN_SELECT)
    .in('trips.blog_id', blogIds)
  return error || !data ? [] : data
}

// Planned trips aren't tied to a blog (they belong to the person who planned
// them), so they're looked up by creator.
async function fetchPlannedRows(userId) {
  const { data, error } = await supabase
    .from('locations')
    .select(PIN_SELECT)
    .eq('trips.user_id', userId)
    .eq('trips.status', 'planned')
  return error || !data ? [] : data
}

// Pins for a blog's map: only places from published posts, for everyone —
// members included — so drafts and plans never show on the blog itself.
// (Your Home map, below, is where drafts and planned trips live.)
export async function fetchBlogPins(blogId) {
  const { data, error } = await supabase
    .from('locations')
    .select('*, trips!inner(status, user_id, blog_id), posts!inner(id, title, status)')
    .eq('trips.blog_id', blogId)
    .eq('posts.status', 'published')
  return error || !data ? [] : groupPinsByPlace(data)
}

// Pins for the signed-in user's home map: every blog they belong to, plus
// their own planned trips.
export async function fetchMyPins(userId, blogIds) {
  const [visited, planned] = await Promise.all([fetchBlogRows(blogIds), fetchPlannedRows(userId)])
  return groupPinsByPlace([...visited, ...planned])
}

// Merge locations at (roughly) the same spot into a single map pin, so a place visited across
// several posts still shows as one marker whose popup links to every post that visited it.
function groupPinsByPlace(rows) {
  const groups = new Map()
  for (const loc of rows) {
    const status = loc.trips?.status ?? 'visited'
    const key = `${status}:${loc.latitude.toFixed(4)},${loc.longitude.toFixed(4)}`
    const visit = loc.posts ? { postId: loc.posts.id, title: loc.posts.title, date: loc.date } : null

    const existing = groups.get(key)
    if (!existing) {
      groups.set(key, {
        id: loc.id,
        name: loc.name,
        longitude: loc.longitude,
        latitude: loc.latitude,
        status,
        date: loc.date,
        visits: visit ? [visit] : [],
      })
    } else {
      if (visit) existing.visits.push(visit)
      if (loc.date && (!existing.date || loc.date > existing.date)) existing.date = loc.date
    }
  }
  return [...groups.values()].map(pin => ({
    ...pin,
    visits: pin.visits.sort((a, b) => (b.date || '').localeCompare(a.date || '')),
  }))
}
