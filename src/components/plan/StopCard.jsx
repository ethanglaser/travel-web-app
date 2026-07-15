import { useState } from 'react'
import { MapPin, MapPinned, ChevronDown, ChevronUp, ArrowUp, ArrowDown, GripVertical, Trash2, X } from 'lucide-react'
import RichEditor from '../editor/RichEditor'
import LocationSearch from '../map/LocationSearch'
import HighlightsEditor from '../map/HighlightsEditor'
import BudgetTable from './BudgetTable'
import { stopDays } from '../../lib/stopDays'

export default function StopCard({
  stop, isFirst, isLast, travelers, isDragging, isDragOver,
  onUpdate, onDelete, onMove, onSetLocation, onClearLocation,
  onAddBudgetItem, onUpdateBudgetItem, onRemoveBudgetItem,
  onAddHighlight, onAddDivider, onReorderHighlight, onUpdateHighlight, onRemoveHighlight,
  onDragHandleStart, onDragHandleEnd,
}) {
  const [showNotes, setShowNotes] = useState(true)
  const [showHighlights, setShowHighlights] = useState(true)
  const [pickingLocation, setPickingLocation] = useState(false)
  const days = stopDays(stop)

  return (
    <div
      className={`border rounded-xl bg-gray-50/50 overflow-hidden transition-opacity ${
        isDragOver ? 'border-amber-400 ring-2 ring-amber-300' : 'border-gray-200'
      } ${isDragging ? 'opacity-40' : ''}`}
    >
      <div className="p-3 space-y-2">
        <div className="flex items-center gap-2">
          <div
            draggable
            onDragStart={onDragHandleStart}
            onDragEnd={onDragHandleEnd}
            className="text-gray-400 hover:text-amber-600 cursor-grab active:cursor-grabbing"
            title="Drag to reorder"
          >
            <GripVertical className="w-4 h-4" />
          </div>
          <div className="flex flex-col">
            <button type="button" onClick={() => onMove(stop.id, -1)} disabled={isFirst} className="text-gray-400 hover:text-amber-600 disabled:opacity-30">
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => onMove(stop.id, 1)} disabled={isLast} className="text-gray-400 hover:text-amber-600 disabled:opacity-30">
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
          <input
            type="text"
            value={stop.name}
            onChange={e => onUpdate(stop.id, { name: e.target.value })}
            placeholder="Destination (e.g. Dublin)"
            className="flex-1 px-2 py-1.5 border border-gray-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button type="button" onClick={() => onDelete(stop.id)} className="p-1.5 text-gray-400 hover:text-red-500">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stop.locations ? (
            <div className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded-lg w-fit">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-[200px]">{stop.locations.name}</span>
              <button type="button" onClick={() => onClearLocation(stop.id)} className="text-amber-400 hover:text-amber-700">
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : pickingLocation ? (
            <div className="w-full">
              <LocationSearch
                onSelect={loc => { onSetLocation(stop.id, loc); setPickingLocation(false) }}
                onClear={() => {}}
              />
            </div>
          ) : (
            <button type="button" onClick={() => setPickingLocation(true)} className="text-xs text-gray-500 hover:text-amber-600 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> Pin on map
            </button>
          )}

          <label className="flex items-center gap-1 text-xs text-gray-500">
            From
            <input type="date" value={stop.start_date ?? ''} onChange={e => onUpdate(stop.id, { start_date: e.target.value || null })}
              className="px-1.5 py-1 border border-gray-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-amber-500" />
          </label>
          <label className="flex items-center gap-1 text-xs text-gray-500">
            To
            <input type="date" value={stop.end_date ?? ''} onChange={e => onUpdate(stop.id, { end_date: e.target.value || null })}
              className="px-1.5 py-1 border border-gray-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-amber-500" />
          </label>
          {!stop.start_date && !stop.end_date && (
            <label className="flex items-center gap-1 text-xs text-gray-500">
              or # days
              <input type="number" min="0" value={stop.duration_days ?? ''} onChange={e => onUpdate(stop.id, { duration_days: e.target.value ? Number(e.target.value) : null })}
                className="w-14 px-1.5 py-1 border border-gray-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-amber-500" />
            </label>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowHighlights(!showHighlights)}
          className="flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-amber-600 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 w-fit"
        >
          {showHighlights ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <MapPinned className="w-3.5 h-3.5" /> Highlights map
        </button>
        {showHighlights && (
          <HighlightsEditor
            highlights={stop.highlights ?? []}
            stopName={stop.name}
            onAdd={loc => onAddHighlight(stop.id, loc)}
            onAddDivider={() => onAddDivider(stop.id)}
            onReorder={(draggedId, targetId) => onReorderHighlight(stop.id, draggedId, targetId)}
            onUpdate={(id, fields) => onUpdateHighlight(stop.id, id, fields)}
            onRemove={id => onRemoveHighlight(stop.id, id)}
          />
        )}

        <button
          type="button"
          onClick={() => setShowNotes(!showNotes)}
          className="flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-amber-600 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 w-fit"
        >
          {showNotes ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          Notes &amp; scratchpad
        </button>
        {showNotes && (
          <RichEditor
            content={stop.notes}
            onChange={notes => onUpdate(stop.id, { notes })}
            placeholder="Things to do, day trips, where to stay, links, leftover ideas…"
          />
        )}

        <BudgetTable
          items={stop.plan_budget_items ?? []}
          days={days}
          travelers={travelers}
          onAdd={() => onAddBudgetItem(stop.id)}
          onUpdate={onUpdateBudgetItem}
          onRemove={onRemoveBudgetItem}
        />
      </div>
    </div>
  )
}
