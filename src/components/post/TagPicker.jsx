import { useState } from 'react'
import { Tag, Plus } from 'lucide-react'

export default function TagPicker({ tags, selectedIds, onToggle, onCreate }) {
  const [newTag, setNewTag] = useState('')
  const [creating, setCreating] = useState(false)

  async function handleCreate(e) {
    // This sits inside the post editor's <form>, so never let Enter/clicks submit it.
    e.preventDefault()
    e.stopPropagation()
    const name = newTag.trim()
    if (!name) return
    setCreating(true)
    await onCreate(name)
    setCreating(false)
    setNewTag('')
  }

  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-medium text-gray-600 mb-1.5">
        <Tag className="w-3.5 h-3.5" /> Tags
      </p>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {tags.map(tag => {
          const selected = selectedIds.includes(tag.id)
          return (
            <button
              key={tag.id}
              type="button"
              onClick={() => onToggle(tag.id)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                selected
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-gray-300 text-gray-600 hover:border-indigo-300'
              }`}
            >
              {tag.name}
            </button>
          )
        })}
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={newTag}
          onChange={e => setNewTag(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleCreate(e) }}
          placeholder="Add a custom tag…"
          className="flex-1 px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="button"
          onClick={handleCreate}
          disabled={creating || !newTag.trim()}
          className="flex items-center gap-1 px-2.5 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200 disabled:opacity-50 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </div>
    </div>
  )
}
