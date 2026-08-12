import { MapPin, Calendar, X } from 'lucide-react'
import LocationSearch from '../map/LocationSearch'

export default function PostLocationsEditor({ locations, onAdd, onRemove, onUpdateDate }) {
  return (
    <div className="space-y-2">
      <LocationSearch key={locations.length} onSelect={onAdd} onClear={() => {}} />

      {locations.length > 0 && (
        <div className="space-y-1.5">
          {locations.map(loc => (
            <div
              key={loc.clientId}
              className="flex flex-wrap items-center gap-2 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5"
            >
              <div className="flex items-center gap-1.5 text-xs text-indigo-700 bg-indigo-50 px-2 py-1 rounded-lg">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[200px]">{loc.name}</span>
              </div>
              <label className="flex items-center gap-1.5 text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded-lg">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <input
                  type="date"
                  value={loc.date || ''}
                  onChange={e => onUpdateDate(loc.clientId, e.target.value)}
                  className="bg-transparent text-xs text-gray-700 focus:outline-none"
                />
              </label>
              <button
                type="button"
                onClick={() => onRemove(loc.clientId)}
                className="ml-auto text-gray-400 hover:text-red-500"
                title="Remove location"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
