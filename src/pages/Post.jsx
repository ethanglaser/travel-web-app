import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import RichEditor from '../components/editor/RichEditor'
import { PlusCircle, MapPin, ChevronDown, ChevronUp, Trash2 } from 'lucide-react'

export default function Post() {
  const { user } = useAuth()
  const [posts, setPosts] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [locationName, setLocationName] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [content, setContent] = useState(null)
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState(null)

  useEffect(() => {
    if (user) fetchPosts()
  }, [user])

  async function fetchPosts() {
    const { data } = await supabase
      .from('posts')
      .select('*, locations(name)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    if (data) setPosts(data)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)

    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .insert({ user_id: user.id, title, status: 'visited' })
      .select()
      .single()

    if (tripError) { alert(tripError.message); setSaving(false); return }

    let locationId = null
    if (locationName && lat && lng) {
      const { data: loc } = await supabase
        .from('locations')
        .insert({
          trip_id: trip.id,
          name: locationName,
          latitude: parseFloat(lat),
          longitude: parseFloat(lng),
        })
        .select()
        .single()
      locationId = loc?.id ?? null
    }

    const { error: postError } = await supabase
      .from('posts')
      .insert({
        user_id: user.id,
        trip_id: trip.id,
        location_id: locationId,
        title,
        content,
      })

    if (postError) alert(postError.message)
    else {
      setShowForm(false)
      setTitle(''); setLocationName(''); setLat(''); setLng(''); setContent(null)
      fetchPosts()
    }
    setSaving(false)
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
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-1.5 bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            New Post
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-4 mb-4 space-y-3">
            <h2 className="font-semibold text-gray-900">New travel post</h2>

            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
              placeholder="Trip title (e.g. Tokyo Weekend)"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={locationName}
                onChange={e => setLocationName(e.target.value)}
                placeholder="Location name"
                className="col-span-3 sm:col-span-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <input
                type="number"
                value={lat}
                onChange={e => setLat(e.target.value)}
                placeholder="Latitude"
                step="any"
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <input
                type="number"
                value={lng}
                onChange={e => setLng(e.target.value)}
                placeholder="Longitude"
                step="any"
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <RichEditor
              content={content}
              onChange={setContent}
              placeholder="Write about your trip…"
            />

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Publish'}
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
                <div>
                  <h3 className="font-semibold text-gray-900">{post.title}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    {post.locations?.name && (
                      <span className="flex items-center gap-1 text-xs text-gray-500">
                        <MapPin className="w-3 h-3" /> {post.locations.name}
                      </span>
                    )}
                    <span className="text-xs text-gray-400">{formatDate(post.created_at)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={e => { e.stopPropagation(); deletePost(post.id) }}
                    className="p-1 text-gray-400 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  {expandedId === post.id ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                </div>
              </div>
              {expandedId === post.id && post.content && (
                <div
                  className="px-4 pb-4 prose prose-sm max-w-none border-t border-gray-100 pt-3"
                  dangerouslySetInnerHTML={{ __html: jsonToHtml(post.content) }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function jsonToHtml(json) {
  if (!json) return ''
  if (typeof json === 'string') return json
  const renderNode = node => {
    if (!node) return ''
    switch (node.type) {
      case 'doc': return (node.content || []).map(renderNode).join('')
      case 'paragraph': return `<p>${(node.content || []).map(renderNode).join('')}</p>`
      case 'heading': return `<h${node.attrs?.level || 2}>${(node.content || []).map(renderNode).join('')}</h${node.attrs?.level || 2}>`
      case 'text': {
        let t = node.text || ''
        if (node.marks) {
          for (const mark of node.marks) {
            if (mark.type === 'bold') t = `<strong>${t}</strong>`
            if (mark.type === 'italic') t = `<em>${t}</em>`
            if (mark.type === 'link') t = `<a href="${mark.attrs?.href}" target="_blank">${t}</a>`
          }
        }
        return t
      }
      case 'bulletList': return `<ul>${(node.content || []).map(renderNode).join('')}</ul>`
      case 'orderedList': return `<ol>${(node.content || []).map(renderNode).join('')}</ol>`
      case 'listItem': return `<li>${(node.content || []).map(renderNode).join('')}</li>`
      case 'blockquote': return `<blockquote>${(node.content || []).map(renderNode).join('')}</blockquote>`
      case 'horizontalRule': return '<hr />'
      case 'image': return `<img src="${node.attrs?.src}" alt="${node.attrs?.alt || ''}" class="rounded-lg max-w-full" />`
      default: return (node.content || []).map(renderNode).join('')
    }
  }
  return renderNode(json)
}
