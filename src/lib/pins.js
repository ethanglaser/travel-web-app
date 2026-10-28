import { supabase } from './supabase'

// trips!inner is required here, not just trips(...) — PostgREST only lets an
// embedded-resource filter restrict the parent rows with an inner join; with a
// plain left join the filter only blanks out the embed, so every user's
// locations would still come back (this was the bug behind "my friend's map
// showed my pins").
export async function fetchUserPins(userId) {
  const { data, error } = await supabase
    .from('locations')
    .select('*, trips!inner(status, user_id), posts(id, title)')
    .eq('trips.user_id', userId)

  if (error || !data) return []
  return groupPinsByPlace(data)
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
