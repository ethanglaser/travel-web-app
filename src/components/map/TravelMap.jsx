import { useState } from 'react'
import Map, { Marker, Popup, NavigationControl } from 'react-map-gl/mapbox'
import { MapPin } from 'lucide-react'
import 'mapbox-gl/dist/mapbox-gl.css'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN

export default function TravelMap({ pins = [], filter = 'all' }) {
  const [viewState, setViewState] = useState({
    longitude: 10,
    latitude: 20,
    zoom: 1.5,
  })
  const [selectedPin, setSelectedPin] = useState(null)

  const filtered = pins.filter(p => {
    if (filter === 'all') return true
    return p.status === filter
  })

  const pinColor = status =>
    status === 'visited' ? '#4f46e5' : status === 'planned' ? '#f59e0b' : '#6b7280'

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

      {filtered.map(pin => (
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
          <div className="cursor-pointer transform hover:scale-110 transition-transform">
            <MapPin
              className="w-6 h-6 drop-shadow-md"
              style={{ color: pinColor(pin.status) }}
              fill={pinColor(pin.status)}
            />
          </div>
        </Marker>
      ))}

      {selectedPin && (
        <Popup
          longitude={selectedPin.longitude}
          latitude={selectedPin.latitude}
          anchor="bottom"
          offset={28}
          onClose={() => setSelectedPin(null)}
          closeButton={true}
          className="z-10"
        >
          <div className="p-1 min-w-[140px]">
            <p className="font-semibold text-gray-900 text-sm">{selectedPin.name}</p>
            <p className="text-xs text-gray-500 mt-0.5 capitalize">{selectedPin.status}</p>
            {selectedPin.date && (
              <p className="text-xs text-gray-400 mt-0.5">{selectedPin.date}</p>
            )}
          </div>
        </Popup>
      )}
    </Map>
  )
}
