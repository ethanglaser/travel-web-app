import { useEffect, useRef } from 'react'
import Map, { Marker } from 'react-map-gl/mapbox'
import 'mapbox-gl/dist/mapbox-gl.css'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN

export default function HighlightsMap({ highlights }) {
  const mapRef = useRef(null)
  const pins = highlights.filter(h => h.kind !== 'divider')

  useEffect(() => {
    if (!mapRef.current || pins.length === 0) return
    const map = mapRef.current.getMap()
    const lats = pins.map(h => h.latitude)
    const lngs = pins.map(h => h.longitude)

    if (pins.length === 1) {
      map.jumpTo({ center: [lngs[0], lats[0]], zoom: 13 })
    } else {
      map.fitBounds(
        [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
        { padding: 50, duration: 0 }
      )
    }
  }, [pins])

  if (pins.length === 0) {
    return (
      <div className="h-40 rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-center text-xs text-gray-400">
        Add highlights to see them on the map
      </div>
    )
  }

  return (
    <div className="h-48 rounded-lg overflow-hidden border border-gray-200">
      <Map
        ref={mapRef}
        initialViewState={{ longitude: pins[0].longitude, latitude: pins[0].latitude, zoom: 12 }}
        style={{ width: '100%', height: '100%' }}
        mapStyle="mapbox://styles/mapbox/outdoors-v12"
        mapboxAccessToken={MAPBOX_TOKEN}
      >
        {pins.map((h, i) => {
          const isDestination = h.kind === 'destination'
          return (
            <Marker key={h.id} longitude={h.longitude} latitude={h.latitude} anchor="bottom">
              <div
                className={`flex items-center justify-center text-white text-xs font-bold border-2 border-white ${
                  isDestination ? 'w-7 h-7 rounded-md bg-rose-600' : 'w-6 h-6 rounded-full bg-amber-500'
                }`}
                style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))' }}
                title={`${h.name} — ${isDestination ? 'Destination / Longer visit' : 'Sight / Quick stop'}`}
              >
                {i + 1}
              </div>
            </Marker>
          )
        })}
      </Map>
    </div>
  )
}
