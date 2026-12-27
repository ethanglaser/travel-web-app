import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import RichEditor from '../components/editor/RichEditor'
import PostContent from '../components/editor/PostContent'
import HighlightsMap from '../components/map/HighlightsMap'
import PostLocationsEditor from '../components/post/PostLocationsEditor'
import TagPicker from '../components/post/TagPicker'
import { PlusCircle, MapPin, MapPinned, ChevronDown, ChevronUp, Trash2, Pencil, ImagePlus, X } from 'lucide-react'

const EMPTY_FORM = { title: '', locations: [], content: null, thumbnailUrl: null, tagIds: [], pinned: false, notify: true }

function hasMiniMap(content) {
  return !!content?.content?.some(node => node.type === 'miniMap')
}

export default function Post() {
  const { user, blogs, activeBlog, setActiveBlogId } = useAuth()
  const [posts, setPosts] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editingPost, setEditingPost] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState(null)
  const [uploadingThumb, setUploadingThumb] = useState(false)
  const [allTags, setAllTags] = useState([])
  const [migratingHighlightIds, setMigratingHighlightIds] = useState([])

  useEffect(() => {
    if (user) fetchTags()
  }, [user])

  useEffect(() => {
    if (activeBlog) fetchPosts()
  }, [activeBlog?.id])

  async function fetchPosts() {
    const { data, error } = await supabase
      .from('posts')
      .select('*, locations(*), highlights(*), post_tags(tags(id, name))')
      .eq('blog_id', activeBlog.id)
    if (error) console.error('fetchPosts failed:', error)
    if (data) {
      const withExtras = data.map(p => ({
        ...p,
        highlights: [...(p.highlights ?? [])].sort((a, b) => a.order_index - b.order_index),
        tags: (p.post_tags ?? []).map(pt => pt.tags),
      }))
      setPosts(withExtras.sort((a, b) => new Date(tripDate(b)) - new Date(tripDate(a))))
    }
  }

  async function fetchTags() {
    const { data, error } = await supabase
      .from('tags')
      .select('*')
      .or(`user_id.is.null,user_id.eq.${user.id}`)
      .order('name')
    if (error) console.error('fetchTags failed:', error)
    if (data) setAllTags(data)
  }

  async function createTag(name) {
    const { data, error } = await supabase.from('tags').insert({ user_id: user.id, name }).select().single()
    if (error) { alert(error.message); return }
    setAllTags(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
    setForm(f => ({ ...f, tagIds: [...f.tagIds, data.id] }))
  }

  function toggleTag(tagId) {
    setForm(f => ({
      ...f,
      tagIds: f.tagIds.includes(tagId) ? f.tagIds.filter(id => id !== tagId) : [...f.tagIds, tagId],
    }))
  }

  async function syncPostTags(postId) {
    await supabase.from('post_tags').delete().eq('post_id', postId)
    if (form.tagIds.length === 0) return
    const { error } = await supabase.from('post_tags').insert(form.tagIds.map(tag_id => ({ post_id: postId, tag_id })))
    if (error) alert(error.message)
  }

  // Posts are ordered by when the trip happened, not when the post was written — the earliest
  // pinned location date, since a multi-stop trip's pins can span several days.
  function tripDate(post) {
    const dates = (post.locations ?? []).map(l => l.date).filter(Boolean).sort()
    return dates[0] || post.created_at
  }

  function handleThumbnailUpload() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = async () => {
      const file = input.files[0]
      if (!file) return

      if (file.size > 5 * 1024 * 1024) {
        alert('Image must be under 5 MB.')
        return
      }

      setUploadingThumb(true)
      const path = `${user.id}/thumb-${Date.now()}-${file.name.replace(/\s+/g, '_')}`
      const { error } = await supabase.storage.from('post-media').upload(path, file)
      setUploadingThumb(false)

      if (error) {
        alert('Upload failed: ' + error.message)
        return
      }

      const { data } = supabase.storage.from('post-media').getPublicUrl(path)
      setForm(f => ({ ...f, thumbnailUrl: data.publicUrl }))
    }
    input.click()
  }

  function addLocation(loc) {
    setForm(f => ({
      ...f,
      locations: [...f.locations, { clientId: crypto.randomUUID(), name: loc.name, latitude: loc.latitude, longitude: loc.longitude, date: '' }],
    }))
  }

  function removeLocation(clientId) {
    setForm(f => ({ ...f, locations: f.locations.filter(l => l.clientId !== clientId) }))
  }

  function updateLocationDate(clientId, date) {
    setForm(f => ({ ...f, locations: f.locations.map(l => (l.clientId === clientId ? { ...l, date } : l)) }))
  }

  function openNewForm() {
    setEditingPost(null)
    setForm(EMPTY_FORM)
    setMigratingHighlightIds([])
    setShowForm(true)
  }

  function openEditForm(post) {
    setEditingPost(post)

    let content = post.content
    const legacyHighlights = post.highlights ?? []
    if (legacyHighlights.length > 0 && !hasMiniMap(content)) {
      const pins = legacyHighlights.map(h => ({ id: h.id, name: h.name, latitude: h.latitude, longitude: h.longitude, kind: h.kind }))
      const miniMapNode = { type: 'miniMap', attrs: { pins, width: '100%' } }
      content = content?.content
        ? { ...content, content: [miniMapNode, ...content.content] }
        : { type: 'doc', content: [miniMapNode, { type: 'paragraph' }] }
      setMigratingHighlightIds(legacyHighlights.map(h => h.id))
    } else {
      setMigratingHighlightIds([])
    }

    setForm({
      title: post.title,
      locations: (post.locations ?? []).map(l => ({ clientId: l.id, id: l.id, name: l.name, latitude: l.latitude, longitude: l.longitude, date: l.date ?? '' })),
      content,
      thumbnailUrl: post.thumbnail_url ?? null,
      tagIds: (post.tags ?? []).map(t => t.id),
      pinned: post.pinned ?? false,
      notify: !post.skip_notification,
    })
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditingPost(null)
    setForm(EMPTY_FORM)
    setMigratingHighlightIds([])
  }

  async function handleSubmit(e, status) {
    e.preventDefault()
    setSaving(true)
    if (editingPost) await updatePost(status)
    else await createPost(status)
    setSaving(false)
  }

  async function createPost(status) {
    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .insert({ user_id: user.id, blog_id: activeBlog.id, title: form.title, status: 'visited' })
      .select()
      .single()

    if (tripError) { alert(tripError.message); return }

    const { data: post, error } = await supabase.from('posts').insert({
      user_id: user.id,
      blog_id: activeBlog.id,
      trip_id: trip.id,
      title: form.title,
      content: form.content,
      thumbnail_url: form.thumbnailUrl,
      status,
      pinned: form.pinned,
      skip_notification: !form.notify,
    }).select().single()

    if (error) { alert(error.message); return }

    if (form.locations.length > 0) {
      const { error: locError } = await supabase.from('locations').insert(
        form.locations.map(l => ({
          trip_id: trip.id,
          post_id: post.id,
          name: l.name,
          latitude: l.latitude,
          longitude: l.longitude,
          date: l.date || null,
        }))
      )
      if (locError) alert(locError.message)
    }

    await syncPostTags(post.id)
    closeForm(); fetchPosts()
  }

  async function updatePost(status) {
    const existingIds = new Set((editingPost.locations ?? []).map(l => l.id))
    const keptIds = new Set(form.locations.filter(l => l.id).map(l => l.id))
    const toDelete = [...existingIds].filter(id => !keptIds.has(id))

    if (toDelete.length > 0) await supabase.from('locations').delete().in('id', toDelete)

    for (const loc of form.locations) {
      if (loc.id) {
        await supabase
          .from('locations')
          .update({ name: loc.name, latitude: loc.latitude, longitude: loc.longitude, date: loc.date || null })
          .eq('id', loc.id)
      } else {
        await supabase.from('locations').insert({
          trip_id: editingPost.trip_id,
          post_id: editingPost.id,
          name: loc.name,
          latitude: loc.latitude,
          longitude: loc.longitude,
          date: loc.date || null,
        })
      }
    }

    // Subscribers are only emailed on the first publish, so the choice is only
    // editable (and saved) until the post has gone live.
    const update = { title: form.title, content: form.content, thumbnail_url: form.thumbnailUrl, status, pinned: form.pinned }
    if (editingPost.status !== 'published') update.skip_notification = !form.notify
    const { error } = await supabase
      .from('posts')
      .update(update)
      .eq('id', editingPost.id)

    if (error) { alert(error.message); return }

    if (migratingHighlightIds.length > 0) {
      await supabase.from('highlights').delete().in('id', migratingHighlightIds)
    }

    await syncPostTags(editingPost.id)
    closeForm(); fetchPosts()
  }

  async function deletePost(postId) {
    if (!confirm('Delete this post?')) return
    await supabase.from('posts').delete().eq('id', postId)
    setPosts(posts.filter(p => p.id !== postId))
  }

  function formatDate(iso) {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  // Home shows at most 6 pinned posts; count the others so the checkbox can stop at the cap.
  const pinnedElsewhere = posts.filter(p => p.pinned && p.id !== editingPost?.id).length

  return (
    <div className="h-full pb-16 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between mb-4">
          {blogs.length > 1 ? (
            <select
              value={activeBlog?.id ?? ''}
              onChange={e => { closeForm(); setActiveBlogId(e.target.value) }}
              className="text-xl font-bold text-gray-900 bg-transparent border-0 -ml-1 pr-6 focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-lg"
            >
              {blogs.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          ) : (
            <h1 className="text-xl font-bold text-gray-900">{activeBlog?.name ?? 'My Posts'}</h1>
          )}
          <button
            onClick={openNewForm}
            className="flex items-center gap-1.5 bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            New Post
          </button>
        </div>

        {showForm && (
          <form onSubmit={e => handleSubmit(e, 'published')} className="bg-white rounded-xl border border-gray-200 p-4 mb-4 space-y-3">
            <h2 className="font-semibold text-gray-900">{editingPost ? 'Edit post' : 'New travel post'}</h2>

            <input
              type="text"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              required
              placeholder="Trip title (e.g. Tokyo Weekend)"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.pinned}
                disabled={!form.pinned && pinnedElsewhere >= 6}
                onChange={e => setForm(f => ({ ...f, pinned: e.target.checked }))}
                className="mt-0.5"
              />
              <span>
                Pin to home page
                <span className="block text-xs text-gray-400">
                  Shown as a tile on the blog's home page ({pinnedElsewhere + (form.pinned ? 1 : 0)} of 6 pinned).
                </span>
              </span>
            </label>

            <div>
              <p className="text-xs font-medium text-gray-600 mb-1.5">Locations (shown as pins on your home map)</p>
              <PostLocationsEditor
                locations={form.locations}
                onAdd={addLocation}
                onRemove={removeLocation}
                onUpdateDate={updateLocationDate}
              />
            </div>

            <div>
              <p className="text-xs font-medium text-gray-600 mb-1.5">Cover image</p>
              {form.thumbnailUrl ? (
                <div className="relative w-full h-36 rounded-lg overflow-hidden group">
                  <img src={form.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setForm(f => ({ ...f, thumbnailUrl: null }))}
                    className="absolute top-2 right-2 p-1.5 bg-black/60 text-white rounded-full hover:bg-black/80"
                    title="Remove cover image"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleThumbnailUpload}
                  disabled={uploadingThumb}
                  className="w-full h-24 flex flex-col items-center justify-center gap-1 border-2 border-dashed border-gray-300 rounded-lg text-gray-400 hover:border-indigo-300 hover:text-indigo-500 transition-colors disabled:opacity-50"
                >
                  <ImagePlus className="w-5 h-5" />
                  <span className="text-xs">{uploadingThumb ? 'Uploading…' : 'Choose a cover image for this trip'}</span>
                </button>
              )}
            </div>

            <TagPicker
              tags={allTags}
              selectedIds={form.tagIds}
              onToggle={toggleTag}
              onCreate={createTag}
            />

            <RichEditor
              key={editingPost?.id ?? 'new'}
              content={form.content}
              onChange={c => setForm(f => ({ ...f, content: c }))}
              placeholder="Write about your trip…"
            />

            <div className="flex flex-wrap items-center gap-2 justify-end">
              {editingPost?.status !== 'published' && (
                <label className="flex items-center gap-1.5 text-sm text-gray-600 mr-auto cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.notify}
                    onChange={e => setForm(f => ({ ...f, notify: e.target.checked }))}
                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Email subscribers when published
                </label>
              )}
              <button type="button" onClick={closeForm} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900">
                Cancel
              </button>
              <button
                type="button"
                onClick={e => handleSubmit(e, 'draft')}
                disabled={saving}
                className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200 disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save draft'}
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                {saving ? 'Saving…' : editingPost?.status === 'published' ? 'Save changes' : 'Publish'}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {posts.length === 0 && !showForm && (
            <div className="text-center py-16 text-gray-400">
              <p className="text-lg mb-2">No posts yet</p>
              <p className="text-sm">Share your first travel story!</p>
            </div>
          )}
          {posts.map(post => (
            <div key={post.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div
                className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50"
                onClick={() => setExpandedId(expandedId === post.id ? null : post.id)}
              >
                {post.thumbnail_url && (
                  <img src={post.thumbnail_url} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0 mr-3" />
                )}
                <div className="min-w-0 flex-1 pr-2">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-semibold text-gray-900 truncate">{post.title}</h3>
                    {post.status === 'draft' && (
                      <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700">
                        Draft
                      </span>
                    )}
                    {post.pinned && (
                      <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                        Pinned
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    {post.locations?.length > 0 && (
                      <span className="flex items-center gap-1 text-xs text-gray-500 truncate">
                        <MapPin className="w-3 h-3 shrink-0" /> {post.locations.map(l => l.name).join(', ')}
                      </span>
                    )}
                    <span className="text-xs text-gray-400 shrink-0">{formatDate(tripDate(post))}</span>
                  </div>
                  {post.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {post.tags.map(tag => (
                        <span key={tag.id} className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600">
                          {tag.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={e => { e.stopPropagation(); openEditForm(post) }}
                    className="p-1.5 text-gray-400 hover:text-indigo-500 rounded-lg hover:bg-indigo-50"
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); deletePost(post.id) }}
                    className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  {expandedId === post.id ? <ChevronUp className="w-4 h-4 text-gray-400 ml-1" /> : <ChevronDown className="w-4 h-4 text-gray-400 ml-1" />}
                </div>
              </div>
              {expandedId === post.id && (
                <div className="border-t border-gray-100">
                  <PostContent
                    content={post.content}
                    blogId={post.blog_id}
                    className="px-4 pt-3 prose prose-sm max-w-none [&_img]:rounded-lg [&_img]:max-w-full [&_a]:text-indigo-600 [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-200 [&_blockquote]:pl-3 [&_blockquote]:text-gray-600"
                    emptyClassName="px-4 pt-3 text-gray-400 italic"
                  />
                  {post.highlights?.length > 0 && (
                    <div className="px-4 pb-4 pt-3">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-gray-600 mb-2">
                        <MapPinned className="w-3.5 h-3.5" /> Legacy highlights map — edit this post to convert it into an inline mini-map
                      </p>
                      <HighlightsMap highlights={post.highlights} />
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
