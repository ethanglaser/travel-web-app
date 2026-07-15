import { useState } from 'react'
import { NodeViewWrapper } from '@tiptap/react'
import { ImagePlus, Trash2, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import Slideshow from './Slideshow'

export default function SlideshowNodeView({ node, updateAttributes, deleteNode }) {
  const { user } = useAuth()
  const [uploading, setUploading] = useState(false)
  const images = node.attrs.images || []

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
          uploaded.push({ src: data.publicUrl, alt: '' })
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
        <Slideshow images={images} />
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
            <button type="button" onClick={deleteNode} className="text-gray-400 hover:text-red-500" title="Delete slideshow">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </NodeViewWrapper>
  )
}
