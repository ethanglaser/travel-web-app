import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { ChevronDown, ChevronUp, ArrowLeft, MapPin, Compass } from 'lucide-react'
import PostContent from '../components/editor/PostContent'

export default function Blog() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const routerLocation = useLocation()
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState(null)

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
      .select('*, locations(name, date)')
      .eq('user_id', user.id)
    if (data) setPosts([...data].sort((a, b) => new Date(tripDate(b)) - new Date(tripDate(a))))
    setLoading(false)
  }

  // Trips are ordered and labeled by when they were visited, not when the post was written.
  function tripDate(post) {
    return post.locations?.date || post.created_at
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
        <div>
          <h1 className="font-bold text-white text-lg leading-tight">
            {profile?.username ? `@${profile.username}'s Blog` : 'My Travel Blog'}
          </h1>
          <p className="text-xs text-slate-500">{posts.length} {posts.length === 1 ? 'trip' : 'trips'}</p>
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

                        <div
                          id={`post-${post.id}`}
                          className={`pl-9 md:pl-0 ${isLeft ? 'md:col-start-1' : 'md:col-start-2'}`}
                        >
                          <div
                            className={`bg-slate-900 rounded-2xl border overflow-hidden transition-colors ${
                              isLinked ? 'border-indigo-400 ring-2 ring-indigo-500/30' : 'border-slate-800'
                            }`}
                          >
                            {/* Thumbnail */}
                            {post.thumbnail_url ? (
                              <img
                                src={post.thumbnail_url}
                                alt={post.title}
                                className="w-full h-48 object-cover"
                              />
                            ) : (
                              <div className="w-full h-48 flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
                                <Compass className="w-10 h-10 text-slate-600" />
                              </div>
                            )}

                            {/* Header */}
                            <button
                              className="w-full flex items-start justify-between gap-2 p-5 hover:bg-slate-800/50 text-left"
                              onClick={() => setExpandedId(isExpanded ? null : post.id)}
                            >
                              <div className="flex-1 min-w-0">
                                <p className="font-semibold text-white text-lg truncate">{post.title}</p>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1.5">
                                  <span className="text-xs text-slate-500">
                                    {formatDate(tripDate(post))}
                                  </span>
                                  {post.locations?.name && (
                                    <span className="flex items-center gap-1 text-xs text-slate-400">
                                      <MapPin className="w-3 h-3" />
                                      {post.locations.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="shrink-0 mt-0.5 text-slate-500">
                                {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                              </div>
                            </button>

                            {/* Expanded content */}
                            {isExpanded && (
                              <PostContent
                                content={post.content}
                                className="px-5 pb-6 pt-1 border-t border-slate-800 prose prose-sm prose-invert max-w-none
                                  [&_img]:rounded-lg [&_img]:max-w-full
                                  [&_a]:text-indigo-400 [&_a]:underline
                                  [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-500/40 [&_blockquote]:pl-3 [&_blockquote]:text-slate-400
                                "
                                emptyClassName="px-5 pb-6 pt-1 border-t border-slate-800 text-slate-500 italic"
                              />
                            )}
                          </div>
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
