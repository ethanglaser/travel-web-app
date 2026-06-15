import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import RichEditor from '../components/editor/RichEditor'
import LocationSearch from '../components/map/LocationSearch'
import { jsonToHtml } from '../lib/jsonToHtml'
import { PlusCircle, MapPin, ChevronDown, ChevronUp, Trash2, Pencil } from 'lucide-react'

const EMPTY_FORM = { title: '', location: null, content: null }

export default function Post() {
  const { user } = useAuth()
  const [posts, setPosts] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editingPost, setEditingPost] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState(null)

  useEffect(() => {
    if (user) fetchPosts()
  }, [user])

  async function fetchPosts() {
    const { data } = await supabase
      .from('posts')
      .select('*, locations(name, latitude, longitude)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    if (data) setPosts(data)
  }

  function openNewForm() {
    setEditingPost(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  function openEditForm(post) {
    setEditingPost(post)
    setForm({
      title: post.title,
      location: post.locations
        ? { name: post.locations.name, latitude: post.locations.latitude, longitude: post.locations.longitude }
        : null,
      content: post.content,
    })
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditingPost(null)
    setForm(EMPTY_FORM)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    if (editingPost) await updatePost()
    else await createPost()
    setSaving(false)
  }

  async function createPost() {
    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .insert({ user_id: user.id, title: form.title, status: 'visited' })
      .select()
      .single()

    if (tripError) { alert(tripError.message); return }

    let locationId = null
    if (form.location) {
      const { data: loc } = await supabase
        .from('locations')
        .insert({
          trip_id: trip.id,
          name: form.location.name,
          latitude: form.location.latitude,
          longitude: form.location.longitude,
        })
        .select()
        .single()
      locationId = loc?.id ?? null
    }

    const { error } = await supabase.from('posts').insert({
      user_id: user.id,
      trip_id: trip.id,
      location_id: locationId,
      title: form.title,
      content: form.content,
    })

    if (error) alert(error.message)
    else { closeForm(); fetchPosts() }
  }

  async function updatePost() {
    if (form.location && editingPost.location_id) {
      await supabase
        .from('locations')
        .update({ name: form.location.name, latitude: form.location.latitude, longitude: form.location.longitude })
        .eq('id', editingPost.location_id)
    } else if (form.location && !editingPost.location_id) {
      const { data: loc } = await supabase
        .from('locations')
        .insert({ trip_id: editingPost.trip_id, name: form.location.name, latitude: form.location.latitude, longitude: form.location.longitude })
        .select()
        .single()
      await supabase.from('posts').update({ location_id: loc.id }).eq('id', editingPost.id)
    }

    const { error } = await supabase
      .from('posts')
      .update({ title: form.title, content: form.content })
      .eq('id', editingPost.id)

    if (error) alert(error.message)
    else { closeForm(); fetchPosts() }
  }

  async function deletePost(postId) {
    if (!confirm('Delete this post?')) return
    await supabase.from('posts').delete().eq('id', postId)
    setPosts(posts.filter(p => p.id !== postId))
  }

  function formatDate(iso) {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  return (
    <div className="h-full pb-16 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold text-gray-900">My Posts</h1>
          <button
            onClick={openNewForm}
            className="flex items-center gap-1.5 bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            New Post
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-4 mb-4 space-y-3">
            <h2 className="font-semibold text-gray-900">{editingPost ? 'Edit post' : 'New travel post'}</h2>

            <input
              type="text"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              required
              placeholder="Trip title (e.g. Tokyo Weekend)"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <LocationSearch
              selectedName={form.location?.name}
              onSelect={loc => setForm(f => ({ ...f, location: loc }))}
              onClear={() => setForm(f => ({ ...f, location: null }))}
            />

            {form.location && (
              <div className="flex items-center gap-1.5 text-xs text-indigo-700 bg-indigo-50 px-2.5 py-1.5 rounded-lg w-fit">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[260px]">{form.location.name}</span>
              </div>
            )}

            <RichEditor
              key={editingPost?.id ?? 'new'}
              content={form.content}
              onChange={c => setForm(f => ({ ...f, content: c }))}
              placeholder="Write about your trip…"
            />

            <div className="flex gap-2 justify-end">
              <button type="button" onClick={closeForm} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                {saving ? 'Saving…' : editingPost ? 'Save changes' : 'Publish'}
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
                <div className="min-w-0 flex-1 pr-2">
                  <h3 className="font-semibold text-gray-900 truncate">{post.title}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    {post.locations?.name && (
                      <span className="flex items-center gap-1 text-xs text-gray-500">
                        <MapPin className="w-3 h-3" /> {post.locations.name}
                      </span>
                    )}
                    <span className="text-xs text-gray-400">{formatDate(post.created_at)}</span>
                  </div>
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
                <div
                  className="px-4 pb-4 prose prose-sm max-w-none border-t border-gray-100 pt-3 [&_img]:rounded-lg [&_img]:max-w-full [&_a]:text-indigo-600 [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-200 [&_blockquote]:pl-3 [&_blockquote]:text-gray-600"
                  dangerouslySetInnerHTML={{ __html: post.content ? jsonToHtml(post.content) : '<p class="text-gray-400 italic">No content.</p>' }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
