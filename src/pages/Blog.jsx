import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { ChevronDown, ChevronUp, ArrowLeft, MapPin } from 'lucide-react'
import { jsonToHtml } from '../lib/jsonToHtml'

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
      .select('*, locations(name)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    if (data) setPosts(data)
    setLoading(false)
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
    const year = formatYear(post.created_at)
    if (!acc[year]) acc[year] = []
    acc[year].push(post)
    return acc
  }, {})

  const years = Object.keys(grouped).sort((a, b) => b - a)

  return (
    <div className="h-full pb-16 overflow-y-auto bg-gray-50">
      {/* Header */}
      <div className="sticky top-0 bg-white border-b border-gray-100 z-10 px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => navigate('/profile')}
          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-bold text-gray-900 text-lg leading-tight">
            {profile?.username ? `@${profile.username}'s Blog` : 'My Travel Blog'}
          </h1>
          <p className="text-xs text-gray-400">{posts.length} {posts.length === 1 ? 'post' : 'posts'}</p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6">
        {loading ? (
          <div className="text-center py-16 text-gray-400">Loading…</div>
        ) : posts.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-lg mb-2">No posts yet</p>
            <p className="text-sm">Head to the Post tab to write your first story.</p>
          </div>
        ) : (
          <div className="relative">
            {/* Vertical timeline line */}
            <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-indigo-100" />

            <div className="space-y-2">
              {years.map(year => (
                <div key={year}>
                  {/* Year marker */}
                  <div className="flex items-center gap-3 mb-4 mt-6 first:mt-0">
                    <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center z-10 shrink-0">
                      <div className="w-2 h-2 rounded-full bg-white" />
                    </div>
                    <span className="text-sm font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                      {year}
                    </span>
                  </div>

                  {/* Posts in this year */}
                  <div className="space-y-3">
                    {grouped[year].map(post => (
                      <div key={post.id} className="flex gap-3">
                        {/* Timeline dot */}
                        <div className="flex flex-col items-center shrink-0 pt-4">
                          <div className="w-3 h-3 rounded-full bg-white border-2 border-indigo-400 z-10" />
                        </div>

                        {/* Post card */}
                        <div
                          id={`post-${post.id}`}
                          className={`flex-1 bg-white rounded-xl border overflow-hidden mb-1 transition-colors ${
                            routerLocation.state?.expandPostId === post.id
                              ? 'border-indigo-300 ring-2 ring-indigo-100'
                              : 'border-gray-200'
                          }`}
                        >
                          {/* Collapsed header */}
                          <button
                            className="w-full flex items-start justify-between p-4 hover:bg-gray-50 text-left"
                            onClick={() =>
                              setExpandedId(expandedId === post.id ? null : post.id)
                            }
                          >
                            <div className="flex-1 min-w-0 pr-2">
                              <p className="font-semibold text-gray-900 truncate">{post.title}</p>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1">
                                <span className="text-xs text-gray-400">
                                  {formatDate(post.created_at)}
                                </span>
                                {post.locations?.name && (
                                  <span className="flex items-center gap-1 text-xs text-gray-500">
                                    <MapPin className="w-3 h-3" />
                                    {post.locations.name}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="shrink-0 mt-0.5 text-gray-400">
                              {expandedId === post.id
                                ? <ChevronUp className="w-5 h-5" />
                                : <ChevronDown className="w-5 h-5" />
                              }
                            </div>
                          </button>

                          {/* Expanded content */}
                          {expandedId === post.id && (
                            <div
                              className="px-4 pb-5 pt-1 border-t border-gray-100 prose prose-sm max-w-none
                                [&_img]:rounded-lg [&_img]:max-w-full
                                [&_a]:text-indigo-600 [&_a]:underline
                                [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-200 [&_blockquote]:pl-3 [&_blockquote]:text-gray-600
                              "
                              dangerouslySetInnerHTML={{ __html: post.content ? jsonToHtml(post.content) : '<p class="text-gray-400 italic">No content.</p>' }}
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
