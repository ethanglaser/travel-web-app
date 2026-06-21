import { useState } from 'react'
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

export default function TravelMap({ pins = [], filter = 'all' }) {
  const navigate = useNavigate()
  const [viewState, setViewState] = useState({ longitude: 10, latitude: 20, zoom: 1.5 })
  const [selectedPin, setSelectedPin] = useState(null)

  const filtered = pins.filter(p => filter === 'all' || p.status === filter)

  return (
    <Map
      {...viewState}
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
                {selectedPin.postId ? (
                  <button
                    onClick={() => navigate('/blog', { state: { expandPostId: selectedPin.postId } })}
                    className="font-semibold text-gray-900 text-sm leading-snug flex-1 text-left hover:text-indigo-600 transition-colors group/link"
                  >
                    <span className="underline decoration-transparent group-hover/link:decoration-indigo-300 underline-offset-2">
                      {selectedPin.name}
                    </span>
                    <ArrowRight className="w-3 h-3 inline-block ml-1 -translate-x-0.5 opacity-0 group-hover/link:opacity-100 group-hover/link:translate-x-0 transition-all" />
                  </button>
                ) : (
                  <p className="font-semibold text-gray-900 text-sm leading-snug flex-1">
                    {selectedPin.name}
                  </p>
                )}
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
            </div>
          </Popup>
        )
      })()}
    </Map>
  )
}
