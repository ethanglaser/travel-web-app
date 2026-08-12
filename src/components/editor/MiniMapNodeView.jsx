import { useRef } from 'react'
import { NodeViewWrapper } from '@tiptap/react'
import { MapPinned, Trash2 } from 'lucide-react'
import HighlightsEditor from '../map/HighlightsEditor'

export default function MiniMapNodeView({ node, updateAttributes, deleteNode }) {
  const pins = node.attrs.pins || []
  const width = node.attrs.width || '100%'
  const mapRef = useRef(null)

  function startResize(e) {
    e.preventDefault()
    const el = mapRef.current
    const parentWidth = el.parentElement.offsetWidth
    const startX = e.clientX
    const startWidth = el.offsetWidth

    function onMove(ev) {
      const newWidth = startWidth + (ev.clientX - startX)
      const pct = Math.min(100, Math.max(40, Math.round((newWidth / parentWidth) * 100)))
      updateAttributes({ width: `${pct}%` })
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  function addPin(loc) {
    updateAttributes({ pins: [...pins, { id: crypto.randomUUID(), name: loc.name, latitude: loc.latitude, longitude: loc.longitude }] })
  }

  function addDivider() {
    updateAttributes({ pins: [...pins, { id: crypto.randomUUID(), name: 'Divider', kind: 'divider' }] })
  }

  function reorderPin(draggedId, targetId) {
    if (!draggedId || draggedId === targetId) return
    const next = [...pins]
    const fromIdx = next.findIndex(p => p.id === draggedId)
    const toIdx = next.findIndex(p => p.id === targetId)
    if (fromIdx === -1 || toIdx === -1) return
    const [moved] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, moved)
    updateAttributes({ pins: next })
  }

  function updatePin(id, fields) {
    updateAttributes({ pins: pins.map(p => (p.id === id ? { ...p, ...fields } : p)) })
  }

  function removePin(id) {
    updateAttributes({ pins: pins.filter(p => p.id !== id) })
  }

  return (
    <NodeViewWrapper className="my-3">
      <div className="border border-gray-200 rounded-lg p-3 bg-gray-50 not-prose">
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-gray-600">
            <MapPinned className="w-3.5 h-3.5" /> Mini map
          </p>
          <button type="button" onClick={deleteNode} className="text-gray-400 hover:text-red-500" title="Delete mini map">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div ref={mapRef} className="relative group/resize mx-auto" style={{ width }}>
          <HighlightsEditor
            highlights={pins}
            onAdd={addPin}
            onAddDivider={addDivider}
            onReorder={reorderPin}
            onUpdate={updatePin}
            onRemove={removePin}
          />
          <div
            onPointerDown={startResize}
            className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-white border border-gray-300 rounded-sm cursor-nwse-resize opacity-0 group-hover/resize:opacity-100 transition-opacity"
            title="Drag to resize"
          />
        </div>
      </div>
    </NodeViewWrapper>
  )
}
