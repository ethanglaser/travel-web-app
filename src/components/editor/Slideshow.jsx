import { useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

export default function Slideshow({ images, width, editable = false, onCaptionChange, onRemoveImage }) {
  const [index, setIndex] = useState(0)
  if (!images || images.length === 0) return null

  const clamped = Math.min(index, images.length - 1)
  const current = images[clamped]
  const prev = () => setIndex(i => (i - 1 + images.length) % images.length)
  const next = () => setIndex(i => (i + 1) % images.length)

  return (
    <div className="not-prose mx-auto my-3" style={{ width: width || '100%', minWidth: 160 }}>
      <div className="relative rounded-lg overflow-hidden bg-black/10 aspect-[4/3] max-h-[75vh] w-full flex items-center justify-center">
        <img src={current.src} alt={current.alt || ''} className="max-w-full max-h-full w-auto h-auto" />
        {editable && onRemoveImage && (
          <button
            type="button"
            onClick={() => onRemoveImage(clamped)}
            aria-label="Remove this photo from the slideshow"
            title="Remove this photo"
            className="absolute right-1.5 top-1.5 p-1.5 bg-black/50 text-white rounded-full hover:bg-red-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous photo"
              className="absolute left-1.5 top-1/2 -translate-y-1/2 p-1.5 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next photo"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="absolute bottom-1.5 right-1.5 text-[10px] font-medium text-white bg-black/50 px-1.5 py-0.5 rounded-full">
              {clamped + 1}/{images.length}
            </span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="flex justify-center gap-1.5 mt-2">
          {images.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Go to photo ${i + 1}`}
              className={`w-1.5 h-1.5 rounded-full transition-colors ${i === clamped ? 'bg-indigo-500' : 'bg-gray-300'}`}
            />
          ))}
        </div>
      )}
      {editable ? (
        <input
          type="text"
          value={current.caption || ''}
          onChange={e => onCaptionChange?.(clamped, e.target.value)}
          onKeyDown={e => e.stopPropagation()}
          placeholder="Add a caption for this photo…"
          className="mt-1.5 w-full text-xs text-gray-500 text-center italic bg-transparent border-none focus:outline-none focus:ring-0 placeholder:text-gray-300"
        />
      ) : (
        current.caption && (
          <p className="mt-1.5 text-xs text-gray-500 text-center italic">{current.caption}</p>
        )
      )}
    </div>
  )
}
