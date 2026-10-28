import { useState, useEffect, useRef } from 'react'
import { Search, MapPin, X } from 'lucide-react'

const GOOGLE_PLACES_KEY = import.meta.env.VITE_GOOGLE_PLACES_KEY

// Each request is billed past the free monthly tier, so keep typing from firing many of them
const DEBOUNCE_MS = 600
const MIN_QUERY_LENGTH = 3

export default function LocationSearch({ onSelect, onClear, selectedName }) {
  const [query, setQuery] = useState(selectedName ?? '')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [prevSelectedName, setPrevSelectedName] = useState(selectedName)
  const timerRef = useRef(null)
  const cacheRef = useRef(new Map())
  const containerRef = useRef(null)

  // Sync display when a selection is cleared externally (adjust state during render, not in an effect)
  if (selectedName !== prevSelectedName) {
    setPrevSelectedName(selectedName)
    if (!selectedName) setQuery('')
  }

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
    if (val.trim().length < MIN_QUERY_LENGTH) { setResults([]); return }

    timerRef.current = setTimeout(async () => {
      const cacheKey = val.trim().toLowerCase()
      const cached = cacheRef.current.get(cacheKey)
      if (cached) { setResults(cached); setOpen(true); return }

      setLoading(true)
      try {
        const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': GOOGLE_PLACES_KEY,
            'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location',
          },
          body: JSON.stringify({ textQuery: val, languageCode: 'en' }),
        })
        const data = await res.json()
        const places = data.places ?? []
        if (res.ok) cacheRef.current.set(cacheKey, places)
        setResults(places)
        setOpen(true)
      } catch (err) {
        console.error('Places search failed:', err)
      }
      setLoading(false)
    }, DEBOUNCE_MS)
  }

  function handleSelect(place) {
    const { latitude, longitude } = place.location
    const name = place.displayName?.text ?? place.formattedAddress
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
          {results.map(place => (
            <button
              key={place.id}
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => handleSelect(place)}
              className="w-full flex items-start gap-2.5 px-3 py-2.5 hover:bg-indigo-50 text-left border-t border-gray-100 first:border-0"
            >
              <MapPin className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{place.displayName?.text}</p>
                <p className="text-xs text-gray-500 truncate">{place.formattedAddress}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
