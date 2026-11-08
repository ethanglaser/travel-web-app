import { useRef } from 'react'
import { NodeViewWrapper } from '@tiptap/react'
import { Trash2 } from 'lucide-react'

export default function ImageNodeView({ node, updateAttributes, deleteNode }) {
  const { src, alt, caption, width } = node.attrs
  const wrapperRef = useRef(null)

  function startResize(e) {
    e.preventDefault()
    const wrapper = wrapperRef.current
    const parentWidth = wrapper.parentElement.offsetWidth
    const startX = e.clientX
    const startWidth = wrapper.offsetWidth

    function onMove(ev) {
      const newWidth = startWidth + (ev.clientX - startX)
      const pct = Math.min(100, Math.max(20, Math.round((newWidth / parentWidth) * 100)))
      updateAttributes({ width: `${pct}%` })
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  return (
    <NodeViewWrapper className="my-3 not-prose">
      <figure ref={wrapperRef} className="relative group mx-auto" style={{ width: width || '100%' }}>
        <img src={src} alt={alt || ''} className="rounded-lg block mx-auto w-auto max-w-full" style={{ maxHeight: '80vh' }} draggable={false} />
        <div
          onPointerDown={startResize}
          className="absolute bottom-1 right-1 w-3.5 h-3.5 bg-white/90 border border-gray-300 rounded-sm cursor-nwse-resize opacity-0 group-hover:opacity-100 transition-opacity"
          title="Drag to resize"
        />
        <button
          type="button"
          onClick={deleteNode}
          className="absolute top-1.5 right-1.5 p-1 bg-black/50 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
          title="Delete image"
        >
          <Trash2 className="w-3 h-3" />
        </button>
        <input
          type="text"
          value={caption || ''}
          onChange={e => updateAttributes({ caption: e.target.value })}
          onKeyDown={e => e.stopPropagation()}
          placeholder="Add a caption…"
          className="mt-1.5 w-full text-xs text-gray-500 text-center italic bg-transparent border-none focus:outline-none focus:ring-0 placeholder:text-gray-300"
        />
      </figure>
    </NodeViewWrapper>
  )
}
