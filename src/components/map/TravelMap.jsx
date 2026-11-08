import { useState, useMemo, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Map, { Marker, Popup, NavigationControl } from 'react-map-gl/mapbox'
import { MapPin, CheckCircle2, Clock, X, ArrowRight } from 'lucide-react'
import 'mapbox-gl/dist/mapbox-gl.css'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN

const STATUS = {
  visited: {
    pinColor: '#4f46e5',
    badge: 'bg-indigo-50 text-indigo-700',
    border: 'border-indigo-400',
    icon: CheckCircle2,
    label: 'Visited',
  },
  planned: {
    pinColor: '#f59e0b',
    badge: 'bg-amber-50 text-amber-600',
    border: 'border-amber-400',
    icon: Clock,
    label: 'Planned',
  },
}

function formatMonthYear(dateStr) {
  if (!dateStr) return null
  // Add time to avoid timezone shift on date-only strings
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
}

const WORLD_VIEW = { longitude: 10, latitude: 20, zoom: 1.5 }
const FIT_OPTIONS = { padding: 60, maxZoom: 8 }

// Smallest box containing every pin, as [[west, south], [east, north]].
function boundsOf(pins) {
  if (pins.length === 0) return null
  const lngs = pins.map(p => p.longitude)
  const lats = pins.map(p => p.latitude)
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]]
}

export default function TravelMap({ pins = [], filter = 'all', blogPath = '/blog' }) {
  const navigate = useNavigate()
  const mapRef = useRef(null)
  const loadedRef = useRef(false)
  const filtered = useMemo(() => pins.filter(p => filter === 'all' || p.status === filter), [pins, filter])
  const bounds = useMemo(() => boundsOf(filtered), [filtered])
  // Start centered on the pins so there's no flash of the whole world before the fit.
  const [viewState, setViewState] = useState(() => {
    const b = boundsOf(pins.filter(p => filter === 'all' || p.status === filter))
    return b
      ? { longitude: (b[0][0] + b[1][0]) / 2, latitude: (b[0][1] + b[1][1]) / 2, zoom: 3 }
      : WORLD_VIEW
  })
  const [selectedPin, setSelectedPin] = useState(null)

  // Re-frame when the set of pins changes (e.g. switching All / Visited / Planned).
  useEffect(() => {
    if (loadedRef.current && bounds) mapRef.current?.fitBounds(bounds, { ...FIT_OPTIONS, duration: 800 })
  }, [bounds])

  return (
    <Map
      ref={mapRef}
      {...viewState}
      onLoad={() => {
        loadedRef.current = true
        if (bounds) mapRef.current?.fitBounds(bounds, { ...FIT_OPTIONS, duration: 0 })
      }}
      onMove={e => setViewState(e.viewState)}
      style={{ width: '100%', height: '100%' }}
      mapStyle="mapbox://styles/mapbox/outdoors-v12"
      mapboxAccessToken={MAPBOX_TOKEN}
      onClick={() => setSelectedPin(null)}
    >
      <NavigationControl position="top-right" />

      {filtered.map(pin => {
        const s = STATUS[pin.status] ?? STATUS.visited
        return (
          <Marker
            key={pin.id}
            longitude={pin.longitude}
            latitude={pin.latitude}
            anchor="bottom"
            onClick={e => {
              e.originalEvent.stopPropagation()
              setSelectedPin(pin)
            }}
          >
            <div className="cursor-pointer group">
              {/* Pulse ring on hover */}
              <div
                className="relative flex items-center justify-center"
                style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.25))' }}
              >
                <MapPin
                  className="w-7 h-7 transition-transform group-hover:scale-125 group-hover:-translate-y-0.5"
                  style={{ color: s.pinColor }}
                  fill={s.pinColor}
                  strokeWidth={1.5}
                  stroke="white"
                />
              </div>
            </div>
          </Marker>
        )
      })}

      {selectedPin && (() => {
        const s = STATUS[selectedPin.status] ?? STATUS.visited
        const Icon = s.icon
        const date = formatMonthYear(selectedPin.date)

        return (
          <Popup
            longitude={selectedPin.longitude}
            latitude={selectedPin.latitude}
            anchor="bottom"
            offset={30}
            onClose={() => setSelectedPin(null)}
            closeButton={false}
            className="wm-popup"
          >
            {/* Colored top accent bar */}
            <div className={`h-1 w-full ${s.border.replace('border-', 'bg-')}`} />

            <div className="px-3.5 py-3">
              {/* Location name + close */}
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-gray-900 text-sm leading-snug flex-1">
                  {selectedPin.name}
                </p>
                <button
                  onClick={() => setSelectedPin(null)}
                  className="text-gray-300 hover:text-gray-500 mt-0.5 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Status badge + date */}
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${s.badge}`}>
                  <Icon className="w-3 h-3" />
                  {s.label}
                </span>
                {date && (
                  <span className="text-xs text-gray-400 flex items-center gap-1">
                    <span className="w-1 h-1 rounded-full bg-gray-300 inline-block" />
                    {date}
                  </span>
                )}
              </div>

              {/* Every post that pinned this spot */}
              {selectedPin.visits?.length > 0 && (
                <div className="flex flex-col mt-2.5 pt-2.5 border-t border-gray-100">
                  {selectedPin.visits.map(visit => (
                    <button
                      key={visit.postId}
                      onClick={() => navigate(blogPath, { state: { expandPostId: visit.postId } })}
                      className="flex items-center justify-between gap-2 py-0.5 text-left text-gray-600 hover:text-indigo-600 transition-colors group/link"
                    >
                      <span className="text-xs truncate underline decoration-transparent group-hover/link:decoration-indigo-300 underline-offset-2">
                        {visit.title}
                      </span>
                      <span className="flex items-center gap-1 text-[11px] text-gray-400 shrink-0">
                        {formatMonthYear(visit.date)}
                        <ArrowRight className="w-3 h-3 -translate-x-0.5 opacity-0 group-hover/link:opacity-100 group-hover/link:translate-x-0 transition-all" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Popup>
        )
      })()}
    </Map>
  )
}
