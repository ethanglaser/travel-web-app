import { ArrowUp, ArrowDown, Trash2 } from 'lucide-react'
import LocationSearch from './LocationSearch'
import HighlightsMap from './HighlightsMap'

export default function HighlightsEditor({ highlights, onAdd, onMove, onRemove }) {
  return (
    <div className="space-y-2">
      <HighlightsMap highlights={highlights} />

      <LocationSearch key={highlights.length} onSelect={onAdd} onClear={() => {}} />

      {highlights.length > 0 && (
        <div className="space-y-1">
          {highlights.map((h, i) => (
            <div key={h.id} className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-2 py-1.5">
              <span className="text-xs font-semibold text-amber-600 w-4 text-center shrink-0">{i + 1}</span>
              <span className="flex-1 text-sm text-gray-800 truncate">{h.name}</span>
              <button type="button" onClick={() => onMove(h.id, -1)} disabled={i === 0} className="text-gray-400 hover:text-amber-600 disabled:opacity-30">
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => onMove(h.id, 1)} disabled={i === highlights.length - 1} className="text-gray-400 hover:text-amber-600 disabled:opacity-30">
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => onRemove(h.id)} className="text-gray-400 hover:text-red-500">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
