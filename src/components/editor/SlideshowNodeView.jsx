import { useRef, useState } from 'react'
import { NodeViewWrapper } from '@tiptap/react'
import { ImagePlus, Trash2, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import Slideshow from './Slideshow'

export default function SlideshowNodeView({ node, updateAttributes, deleteNode }) {
  const { user } = useAuth()
  const [uploading, setUploading] = useState(false)
  const images = node.attrs.images || []
  const width = node.attrs.width || '100%'
  const slideRef = useRef(null)

  function startResize(e) {
    e.preventDefault()
    const el = slideRef.current
    const parentWidth = el.parentElement.offsetWidth
    const startX = e.clientX
    const startWidth = el.offsetWidth

    function onMove(ev) {
      const newWidth = startWidth + (ev.clientX - startX)
      const pct = Math.min(100, Math.max(25, Math.round((newWidth / parentWidth) * 100)))
      updateAttributes({ width: `${pct}%` })
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  function handleCaptionChange(i, caption) {
    updateAttributes({ images: images.map((img, idx) => (idx === i ? { ...img, caption } : img)) })
  }

  function addImages() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.multiple = true
    input.onchange = async () => {
      const files = Array.from(input.files || [])
      if (files.length === 0) return

      setUploading(true)
      const uploaded = []
      for (const file of files) {
        if (file.size > 5 * 1024 * 1024) continue
        const path = `${user.id}/${Date.now()}-${file.name.replace(/\s+/g, '_')}`
        const { error } = await supabase.storage.from('post-media').upload(path, file)
        if (!error) {
          const { data } = supabase.storage.from('post-media').getPublicUrl(path)
          uploaded.push({ src: data.publicUrl, alt: '', caption: '' })
        }
      }
      setUploading(false)
      if (uploaded.length > 0) updateAttributes({ images: [...images, ...uploaded] })
    }
    input.click()
  }

  function removeImage(i) {
    const next = images.filter((_, idx) => idx !== i)
    if (next.length === 0) deleteNode()
    else updateAttributes({ images: next })
  }

  return (
    <NodeViewWrapper className="my-3">
      <div className="border border-gray-200 rounded-lg p-3 bg-gray-50 not-prose">
        <div ref={slideRef} className="relative group/resize mx-auto" style={{ width }}>
          <Slideshow images={images} width="100%" editable onCaptionChange={handleCaptionChange} onRemoveImage={removeImage} />
          <div
            onPointerDown={startResize}
            className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-white border border-gray-300 rounded-sm cursor-nwse-resize opacity-0 group-hover/resize:opacity-100 transition-opacity"
            title="Drag to resize"
          />
        </div>
        <div className="flex items-center justify-between gap-2 mt-3 flex-wrap">
          <div className="flex flex-wrap gap-1.5">
            {images.map((img, i) => (
              <div key={i} className="relative group">
                <img src={img.src} alt="" className="w-10 h-10 rounded object-cover border border-gray-200" />
                <button
                  type="button"
                  onClick={() => removeImage(i)}
                  className="absolute -top-1.5 -right-1.5 p-0.5 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Remove photo"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={addImages}
              disabled={uploading}
              className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
            >
              <ImagePlus className="w-3.5 h-3.5" /> {uploading ? 'Uploading…' : 'Add photos'}
            </button>
            <button type="button" onClick={() => { if (images.length < 2 || window.confirm(`Delete the whole slideshow (${images.length} photos)?`)) deleteNode() }} className="text-gray-400 hover:text-red-500" title="Delete entire slideshow">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </NodeViewWrapper>
  )
}
