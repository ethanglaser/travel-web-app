import { useState } from 'react'
import { GripVertical, Trash2, Camera, Flag, Minus, Download } from 'lucide-react'
import LocationSearch from './LocationSearch'
import HighlightsMap from './HighlightsMap'
import { downloadKml } from '../../lib/exportKml'

const KINDS = {
  sight: { label: 'Sight / Quick stop', icon: Camera, active: 'bg-amber-100 text-amber-700' },
  destination: { label: 'Destination / Longer visit', icon: Flag, active: 'bg-rose-100 text-rose-700' },
}

export default function HighlightsEditor({ highlights, stopName, onAdd, onAddDivider, onReorder, onUpdate, onRemove }) {
  const [draggedId, setDraggedId] = useState(null)
  const [dragOverId, setDragOverId] = useState(null)

  const locationIndices = []
  for (let i = 0, count = 0; i < highlights.length; i++) {
    if (highlights[i].kind !== 'divider') count += 1
    locationIndices.push(count)
  }

  return (
    <div className="space-y-2">
      <HighlightsMap highlights={highlights} />

      <div className="flex items-center gap-2">
        <div className="flex-1">
          <LocationSearch key={highlights.length} onSelect={onAdd} onClear={() => {}} />
        </div>
        <button
          type="button"
          onClick={onAddDivider}
          title="Add a divider to group highlights"
          className="flex items-center gap-1 text-xs text-gray-500 hover:text-amber-600 border border-gray-200 rounded-lg px-2 py-2 shrink-0"
        >
          <Minus className="w-3.5 h-3.5" /> Divider
        </button>
        {highlights.some(h => h.kind !== 'divider') && (
          <button
            type="button"
            onClick={() => downloadKml(highlights, stopName)}
            title="Export pins as a KML file to import into Google My Maps"
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-amber-600 border border-gray-200 rounded-lg px-2 py-2 shrink-0"
          >
            <Download className="w-3.5 h-3.5" /> Export
          </button>
        )}
      </div>

      {highlights.length > 0 && (
        <div className="space-y-1">
          {highlights.map((h, i) => {
            const isDivider = h.kind === 'divider'

            return (
              <div
                key={h.id}
                onDragOver={e => { e.preventDefault(); if (draggedId && draggedId !== h.id) setDragOverId(h.id) }}
                onDragLeave={() => setDragOverId(prev => (prev === h.id ? null : prev))}
                onDrop={e => { e.preventDefault(); onReorder(draggedId, h.id); setDraggedId(null); setDragOverId(null) }}
                className={`flex items-center gap-2 rounded-lg px-2 py-1.5 transition-opacity ${
                  isDivider ? 'bg-gray-100' : 'bg-white border'
                } ${dragOverId === h.id ? 'border-amber-400 ring-2 ring-amber-300' : 'border-gray-200'} ${
                  draggedId === h.id ? 'opacity-40' : ''
                }`}
              >
                <div
                  draggable
                  onDragStart={() => setDraggedId(h.id)}
                  onDragEnd={() => { setDraggedId(null); setDragOverId(null) }}
                  className="text-gray-400 hover:text-amber-600 cursor-grab active:cursor-grabbing shrink-0"
                  title="Drag to reorder"
                >
                  <GripVertical className="w-3.5 h-3.5" />
                </div>

                {isDivider ? (
                  <input
                    type="text"
                    value={h.name}
                    onChange={e => onUpdate(h.id, { name: e.target.value })}
                    placeholder="Divider label (e.g. Day 2)"
                    className="flex-1 bg-transparent text-xs font-semibold uppercase tracking-wide text-gray-500 focus:outline-none"
                  />
                ) : (
                  <>
                    <span className="text-xs font-semibold text-amber-600 w-4 text-center shrink-0">{locationIndices[i]}</span>
                    <span className="flex-1 text-sm text-gray-800 truncate">{h.name}</span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {Object.entries(KINDS).map(([key, k]) => (
                        <button
                          key={key}
                          type="button"
                          title={k.label}
                          onClick={() => onUpdate(h.id, { kind: key })}
                          className={`p-1 rounded ${h.kind === key || (!h.kind && key === 'sight') ? k.active : 'text-gray-300 hover:text-gray-500'}`}
                        >
                          <k.icon className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>
                  </>
                )}

                <button type="button" onClick={() => onRemove(h.id)} className="text-gray-400 hover:text-red-500">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
