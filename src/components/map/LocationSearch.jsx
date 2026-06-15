import { useState, useEffect, useRef } from 'react'
import { Search, MapPin, X } from 'lucide-react'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN

export default function LocationSearch({ onSelect, onClear, selectedName }) {
  const [query, setQuery] = useState(selectedName ?? '')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const timerRef = useRef(null)
  const containerRef = useRef(null)

  // Sync display when a selection is cleared externally
  useEffect(() => {
    if (!selectedName) setQuery('')
  }, [selectedName])

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function handleChange(e) {
    const val = e.target.value
    setQuery(val)
    onClear?.()

    clearTimeout(timerRef.current)
    if (val.length < 2) { setResults([]); return }

    timerRef.current = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(val)}.json?access_token=${MAPBOX_TOKEN}&limit=6&types=place,locality,neighborhood,address,poi,region,country`
        )
        const data = await res.json()
        setResults(data.features ?? [])
        setOpen(true)
      } catch {}
      setLoading(false)
    }, 300)
  }

  function handleSelect(feature) {
    const [longitude, latitude] = feature.center
    const name = feature.place_name
    setQuery(name)
    setResults([])
    setOpen(false)
    onSelect({ name, latitude, longitude })
  }

  function handleClear() {
    setQuery('')
    setResults([])
    setOpen(false)
    onClear?.()
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={handleChange}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder="Search for a location…"
          className="w-full pl-9 pr-8 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        {query && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {open && (results.length > 0 || loading) && (
        <div className="absolute z-30 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
          {loading && (
            <div className="px-4 py-3 text-sm text-gray-400">Searching…</div>
          )}
          {results.map(feature => (
            <button
              key={feature.id}
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => handleSelect(feature)}
              className="w-full flex items-start gap-2.5 px-3 py-2.5 hover:bg-indigo-50 text-left border-t border-gray-100 first:border-0"
            >
              <MapPin className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{feature.text}</p>
                <p className="text-xs text-gray-500 truncate">{feature.place_name}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
