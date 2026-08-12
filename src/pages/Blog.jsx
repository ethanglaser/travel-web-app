import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { ArrowLeft } from 'lucide-react'
import PostCard from '../components/post/PostCard'

export default function Blog() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const routerLocation = useLocation()
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState(null)
  const [viewMode, setViewMode] = useState('timeline')
  const [selectedTagId, setSelectedTagId] = useState(null)

  useEffect(() => {
    if (user) fetchPosts()
  }, [user])

  // Deep-link from a map pin: auto-expand and scroll to the linked post
  useEffect(() => {
    const expandPostId = routerLocation.state?.expandPostId
    if (!expandPostId || posts.length === 0) return
    setExpandedId(expandPostId)
    const timer = setTimeout(() => {
      document.getElementById(`post-${expandPostId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 150)
    return () => clearTimeout(timer)
  }, [routerLocation.state, posts])

  async function fetchPosts() {
    const { data } = await supabase
      .from('posts')
      .select('*, locations(name, date), highlights(*), post_tags(tags(id, name))')
      .eq('user_id', user.id)
      .eq('status', 'published')
    if (data) {
      const withTags = data.map(p => ({ ...p, tags: (p.post_tags ?? []).map(pt => pt.tags) }))
      setPosts(withTags.sort((a, b) => new Date(tripDate(b)) - new Date(tripDate(a))))
    }
    setLoading(false)
  }

  // Trips are ordered and labeled by when they were visited, not when the post was written — the
  // earliest pinned location date, since a multi-stop trip's pins can span several days.
  function tripDate(post) {
    const dates = (post.locations ?? []).map(l => l.date).filter(Boolean).sort()
    return dates[0] || post.created_at
  }

  function formatDate(iso) {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
  }

  function formatYear(iso) {
    return new Date(iso).getFullYear()
  }

  // Group posts by year for year separators
  const grouped = posts.reduce((acc, post) => {
    const year = formatYear(tripDate(post))
    if (!acc[year]) acc[year] = []
    acc[year].push(post)
    return acc
  }, {})

  const years = Object.keys(grouped).sort((a, b) => b - a)

  // Flat, globally-alternating index across all years so the zigzag stays
  // consistent even as year groups (with their own marker rows) interleave.
  let cardIndex = 0

  const allTags = useMemo(() => {
    const byId = new Map()
    posts.forEach(post => (post.tags ?? []).forEach(tag => byId.set(tag.id, tag)))
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [posts])

  const taggedPosts = useMemo(() => {
    if (!selectedTagId) return []
    return posts
      .filter(post => post.tags?.some(tag => tag.id === selectedTagId))
      .sort((a, b) => a.title.localeCompare(b.title))
  }, [posts, selectedTagId])

  return (
    <div className="h-full pb-16 overflow-y-auto bg-slate-950 text-slate-100">
      {/* Header */}
      <div className="sticky top-0 bg-slate-950/90 backdrop-blur border-b border-slate-800 z-20 px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => navigate('/profile')}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="font-bold text-white text-lg leading-tight">
            {profile?.username ? `@${profile.username}'s Blog` : 'My Travel Blog'}
          </h1>
          <p className="text-xs text-slate-500">{posts.length} {posts.length === 1 ? 'trip' : 'trips'}</p>
        </div>
        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-1 shrink-0">
          <button
            onClick={() => setViewMode('timeline')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'timeline' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Timeline
          </button>
          <button
            onClick={() => setViewMode('tags')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'tags' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Tags
          </button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-10">
        {loading ? (
          <div className="text-center py-16 text-slate-500">Loading…</div>
        ) : posts.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <p className="text-lg mb-2">No posts yet</p>
            <p className="text-sm">Head to the Post tab to write your first story.</p>
          </div>
        ) : viewMode === 'tags' ? (
          <div>
            <div className="flex flex-wrap gap-2 mb-8">
              {allTags.map(tag => (
                <button
                  key={tag.id}
                  onClick={() => setSelectedTagId(tag.id === selectedTagId ? null : tag.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    tag.id === selectedTagId
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-indigo-500/50 hover:text-slate-200'
                  }`}
                >
                  {tag.name}
                </button>
              ))}
            </div>

            {!selectedTagId ? (
              <div className="text-center py-16 text-slate-500">Select a tag above to see trips.</div>
            ) : taggedPosts.length === 0 ? (
              <div className="text-center py-16 text-slate-500">No trips tagged with this yet.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {taggedPosts.map(post => (
                  <PostCard
                    key={post.id}
                    post={post}
                    isExpanded={expandedId === post.id}
                    isLinked={routerLocation.state?.expandPostId === post.id}
                    onToggle={() => setExpandedId(expandedId === post.id ? null : post.id)}
                    formatDate={formatDate}
                    tripDate={tripDate}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="relative">
            {/* Vertical timeline line: centered on md+, left-aligned on mobile */}
            <div className="absolute left-4 md:left-1/2 top-0 bottom-0 w-px bg-slate-800 md:-translate-x-1/2" />

            <div className="space-y-12 md:space-y-20">
              {years.map(year => (
                <div key={year} className="space-y-12 md:space-y-20">
                  {/* Year marker, centered on the timeline line */}
                  <div className="relative flex justify-start md:justify-center">
                    <span className="ml-9 md:ml-0 z-10 text-sm font-bold text-indigo-300 bg-indigo-500/10 border border-indigo-500/30 px-4 py-1 rounded-full">
                      {year}
                    </span>
                  </div>

                  {grouped[year].map(post => {
                    const isLeft = cardIndex % 2 === 0
                    cardIndex += 1
                    const isLinked = routerLocation.state?.expandPostId === post.id
                    const isExpanded = expandedId === post.id

                    return (
                      <div key={post.id} className="relative md:grid md:grid-cols-2 md:gap-x-12">
                        {/* Timeline dot */}
                        <div className="absolute left-4 md:left-1/2 top-6 w-3 h-3 rounded-full bg-indigo-400 ring-4 ring-slate-950 -translate-x-1/2 z-10" />

                        <div className={`pl-9 md:pl-0 ${isLeft ? 'md:col-start-1' : 'md:col-start-2'}`}>
                          <PostCard
                            post={post}
                            isExpanded={isExpanded}
                            isLinked={isLinked}
                            onToggle={() => setExpandedId(isExpanded ? null : post.id)}
                            formatDate={formatDate}
                            tripDate={tripDate}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
