import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import TravelMap from '../components/map/TravelMap'
import { Filter } from 'lucide-react'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'visited', label: 'Visited' },
  { value: 'planned', label: 'Planned' },
]

export default function Home() {
  const { user } = useAuth()
  const [pins, setPins] = useState([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    fetchPins()
  }, [user])

  async function fetchPins() {
    // trips!inner is required here, not just trips(...) — PostgREST only lets an
    // embedded-resource filter restrict the parent rows with an inner join; with a
    // plain left join the filter only blanks out the embed, so every user's
    // locations would still come back (this was the bug behind "my friend's map
    // showed my pins").
    const { data, error } = await supabase
      .from('locations')
      .select('*, trips!inner(status, user_id), posts(id, title)')
      .eq('trips.user_id', user.id)

    if (!error && data) setPins(groupPinsByPlace(data))
    setLoading(false)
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

  return (
    <div className="h-full flex flex-col pb-16">
      {/* Filter bar */}
      <div className="flex items-center gap-2 px-4 py-2 bg-white border-b border-gray-100 z-10">
        <Filter className="w-4 h-4 text-gray-400 shrink-0" />
        <div className="flex gap-1">
          {FILTERS.map(f => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                filter === f.value
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-3 text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-indigo-600 inline-block" /> Visited
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> Planned
          </span>
        </div>
      </div>

      {/* Map */}
      <div className="flex-1 relative">
        {loading ? (
          <div className="absolute inset-0 flex items-center justify-center text-gray-400">
            Loading map…
          </div>
        ) : (
          <TravelMap pins={pins} filter={filter} />
        )}
      </div>
    </div>
  )
}
