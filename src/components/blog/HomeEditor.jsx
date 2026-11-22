import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { pickAndUploadImage } from '../../lib/uploadImage'
import { X, ImagePlus, ChevronUp, ChevronDown } from 'lucide-react'

const MAX_PINS = 6

// A preview + "upload" + "or pick one of your post covers" control, used for
// the blog cover photo and for each pinned tag's background.
function ImagePicker({ value, onChange, suggestions, userId, emptyLabel }) {
  const [uploading, setUploading] = useState(false)

  async function upload() {
    setUploading(true)
    const url = await pickAndUploadImage(userId, 'home')
    setUploading(false)
    if (url) onChange(url)
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {value ? (
          <div className="relative w-28 h-20 rounded-lg overflow-hidden shrink-0">
            <img src={value} alt="" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(null)}
              className="absolute top-1 right-1 p-1 bg-black/60 text-white rounded-full hover:bg-black/80"
              title="Remove photo"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <div className="w-28 h-20 rounded-lg border border-dashed border-slate-700 flex items-center justify-center text-[11px] text-slate-500 text-center px-2 shrink-0">
            {emptyLabel}
          </div>
        )}
        <button
          type="button"
          onClick={upload}
          disabled={uploading}
          className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white px-3 py-1.5 rounded-lg border border-slate-700 disabled:opacity-50"
        >
          <ImagePlus className="w-3.5 h-3.5" /> {uploading ? 'Uploading…' : 'Upload photo'}
        </button>
      </div>
      {suggestions.length > 0 && (
        <div>
          <p className="text-[11px] text-slate-500 mb-1">Or use a photo from one of your posts:</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {suggestions.map(s => (
              <button
                key={s.id}
                type="button"
                onClick={() => onChange(s.url)}
                title={s.title}
                className={`shrink-0 w-16 h-12 rounded-md overflow-hidden border-2 ${
                  value === s.url ? 'border-indigo-400' : 'border-transparent hover:border-slate-600'
                }`}
              >
                <img src={s.url} alt={s.title} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// Full-screen editor for the blog's home page: cover photo, intro, up to 6
// pinned tags (each with a photo) and up to 6 pinned posts.
export default function HomeEditor({ blog, posts, tags, onClose, onSaved }) {
  const { user } = useAuth()
  const [bio, setBio] = useState(blog.bio ?? '')
  const [coverUrl, setCoverUrl] = useState(blog.cover_url ?? null)
  // Drop pins whose tag no longer exists / has no published posts.
  const [pinnedTags, setPinnedTags] = useState(() =>
    (blog.pinned_tags ?? []).filter(pt => tags.some(t => t.id === pt.tag_id))
  )
  const [pinnedPostIds, setPinnedPostIds] = useState(() => new Set(posts.filter(p => p.pinned).map(p => p.id)))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const tagById = new Map(tags.map(t => [t.id, t]))
  const unpinnedTags = tags.filter(t => !pinnedTags.some(pt => pt.tag_id === t.id))
  const coverSuggestions = posts
    .filter(p => p.thumbnail_url)
    .map(p => ({ id: p.id, url: p.thumbnail_url, title: p.title }))

  function suggestionsForTag(tagId) {
    return posts
      .filter(p => p.thumbnail_url && p.tags?.some(t => t.id === tagId))
      .map(p => ({ id: p.id, url: p.thumbnail_url, title: p.title }))
  }

  function addTag(tagId) {
    if (!tagId || pinnedTags.length >= MAX_PINS) return
    setPinnedTags(list => [...list, { tag_id: tagId, image_url: null }])
  }

  function updateTagImage(tagId, image_url) {
    setPinnedTags(list => list.map(pt => (pt.tag_id === tagId ? { ...pt, image_url } : pt)))
  }

  function moveTag(index, delta) {
    setPinnedTags(list => {
      const next = [...list]
      const target = index + delta
      if (target < 0 || target >= next.length) return list
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function togglePost(id) {
    setPinnedPostIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else if (next.size < MAX_PINS) next.add(id)
      return next
    })
  }

  async function save() {
    setSaving(true)
    setError(null)
    const changes = { bio: bio.trim() || null, cover_url: coverUrl, pinned_tags: pinnedTags }
    const { error: blogError } = await supabase.from('blogs').update(changes).eq('id', blog.id)
    if (blogError) {
      setSaving(false)
      setError(
        /pinned_tags|cover_url/.test(blogError.message)
          ? 'The database is missing the new home-page columns — run the latest block of supabase-schema.sql first.'
          : blogError.message
      )
      return
    }

    // Only touch posts whose pin actually changed.
    const toPin = posts.filter(p => pinnedPostIds.has(p.id) && !p.pinned).map(p => p.id)
    const toUnpin = posts.filter(p => !pinnedPostIds.has(p.id) && p.pinned).map(p => p.id)
    const results = await Promise.all([
      toPin.length ? supabase.from('posts').update({ pinned: true }).in('id', toPin) : null,
      toUnpin.length ? supabase.from('posts').update({ pinned: false }).in('id', toUnpin) : null,
    ])
    const postError = results.find(r => r?.error)?.error
    setSaving(false)
    if (postError) { setError(postError.message); return }
    onSaved(changes)
  }

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-950/95 backdrop-blur text-slate-100">
      <div className="max-w-3xl mx-auto px-4 py-6 pb-28 space-y-8">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Edit home page</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400" title="Close without saving">
            <X className="w-5 h-5" />
          </button>
        </div>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-white">Cover photo & intro</h3>
          <ImagePicker
            value={coverUrl}
            onChange={setCoverUrl}
            suggestions={coverSuggestions}
            userId={user.id}
            emptyLabel="One photo that sums up the blog"
          />
          <textarea
            value={bio}
            onChange={e => setBio(e.target.value)}
            rows={4}
            maxLength={600}
            placeholder="A short intro — who you are, what this blog is about…"
            className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </section>

        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-white">Pinned tags</h3>
            <span className="text-xs text-slate-500">{pinnedTags.length} of {MAX_PINS}</span>
          </div>
          {pinnedTags.map((pt, i) => (
            <div key={pt.tag_id} className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-2">
                <p className="flex-1 font-medium text-white">{tagById.get(pt.tag_id)?.name}</p>
                <button type="button" onClick={() => moveTag(i, -1)} disabled={i === 0} className="p-1 text-slate-400 hover:text-white disabled:opacity-30" title="Move up">
                  <ChevronUp className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => moveTag(i, 1)} disabled={i === pinnedTags.length - 1} className="p-1 text-slate-400 hover:text-white disabled:opacity-30" title="Move down">
                  <ChevronDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPinnedTags(list => list.filter(x => x.tag_id !== pt.tag_id))}
                  className="p-1 text-slate-400 hover:text-red-400"
                  title="Unpin"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ImagePicker
                value={pt.image_url}
                onChange={url => updateTagImage(pt.tag_id, url)}
                suggestions={suggestionsForTag(pt.tag_id)}
                userId={user.id}
                emptyLabel="Defaults to a post's cover"
              />
            </div>
          ))}
          {pinnedTags.length < MAX_PINS && unpinnedTags.length > 0 && (
            <select
              value=""
              onChange={e => addTag(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Pin a tag…</option>
              {unpinnedTags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
          {tags.length === 0 && (
            <p className="text-xs text-slate-500">Tag some published posts first — only tags in use can be pinned.</p>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h3 className="text-sm font-semibold text-white">Pinned posts</h3>
            <span className="text-xs text-slate-500">{pinnedPostIds.size} of {MAX_PINS}</span>
          </div>
          {posts.length === 0 && <p className="text-xs text-slate-500">No published posts yet.</p>}
          <div className="space-y-1.5">
            {posts.map(post => {
              const checked = pinnedPostIds.has(post.id)
              const disabled = !checked && pinnedPostIds.size >= MAX_PINS
              return (
                <label
                  key={post.id}
                  className={`flex items-center gap-3 bg-slate-900 border rounded-lg px-3 py-2 text-sm ${
                    checked ? 'border-indigo-500/60' : 'border-slate-800'
                  } ${disabled ? 'opacity-40' : 'cursor-pointer'}`}
                >
                  <input type="checkbox" checked={checked} disabled={disabled} onChange={() => togglePost(post.id)} />
                  {post.thumbnail_url && <img src={post.thumbnail_url} alt="" className="w-10 h-8 rounded object-cover shrink-0" />}
                  <span className="truncate">{post.title}</span>
                </label>
              )
            })}
          </div>
        </section>

        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>

      <div className="fixed bottom-0 inset-x-0 bg-slate-950/95 border-t border-slate-800 px-4 py-3 flex justify-end gap-2">
        <button onClick={onClose} className="px-4 py-2 text-sm text-slate-400 hover:text-white">Cancel</button>
        <button
          onClick={save}
          disabled={saving}
          className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  )
}
