import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { ArrowLeft, UserPlus, Check } from 'lucide-react'
import PostCard from '../post/PostCard'
import SubscribeForm from './SubscribeForm'
import TravelMap from '../map/TravelMap'
import { fetchBlogPins } from '../../lib/pins'
import { postPath } from '../../lib/postPath'

// Renders a blog's published posts, either as a member's own view of their
// active blog (isOwnerView, reached via /blog, `blog` passed in) or a public
// read-only view for any visitor — logged in or not — reached via /b/:slug.
export default function BlogView({ blog: ownBlog = null, slug, isOwnerView = false }) {
  const { session, user, blogs: myBlogs } = useAuth()
  const navigate = useNavigate()
  const routerLocation = useLocation()
  const [fetchedBlog, setFetchedBlog] = useState(null)
  const [blogLoading, setBlogLoading] = useState(!isOwnerView)
  const [authorsByPost, setAuthorsByPost] = useState({})
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState(null)
  const [viewMode, setViewMode] = useState('timeline')
  const [selectedTagId, setSelectedTagId] = useState(null)
  const [following, setFollowing] = useState(false)
  const [pins, setPins] = useState([])
  const [pinsLoading, setPinsLoading] = useState(true)

  const blog = isOwnerView ? ownBlog : fetchedBlog
  const blogId = blog?.id
  const isMember = !!blogId && myBlogs.some(b => b.id === blogId)
  useEffect(() => {
    if (isOwnerView) return
    let cancelled = false
    setBlogLoading(true)
    supabase.from('blogs').select('*').eq('slug', slug).maybeSingle().then(({ data }) => {
      if (!cancelled) {
        setFetchedBlog(data)
        setBlogLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [isOwnerView, slug])

  useEffect(() => {
    if (blogId) fetchPosts()
  }, [blogId])

  useEffect(() => {
    if (!blogId) return
    setPinsLoading(true)
    fetchBlogPins(blogId).then(data => {
      setPins(data)
      setPinsLoading(false)
    })
  }, [blogId])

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

  useEffect(() => {
    if (!user || !blogId || isMember) return
    supabase
      .from('blog_follows')
      .select('follower_id')
      .eq('follower_id', user.id)
      .eq('blog_id', blogId)
      .maybeSingle()
      .then(({ data }) => setFollowing(!!data))
  }, [user, blogId, isMember])

  async function fetchPosts() {
    setLoading(true)
    const { data } = await supabase
      .from('posts')
      .select('*, locations(name, date), highlights(*), post_tags(tags(id, name)), post_authors(user_id)')
      .eq('blog_id', blogId)
      .eq('status', 'published')
    if (data) {
      await loadAuthors(data)
      const withTags = data.map(p => ({ ...p, tags: (p.post_tags ?? []).map(pt => pt.tags) }))
      setPosts(withTags.sort((a, b) => new Date(tripDate(b)) - new Date(tripDate(a))))
    }
    setLoading(false)
  }

  // post_authors points at auth users, not profiles, so usernames are looked up separately.
  async function loadAuthors(rows) {
    const ids = [...new Set(rows.flatMap(p => (p.post_authors ?? []).map(a => a.user_id)))]
    if (ids.length === 0) return
    const { data: authorProfiles } = await supabase.from('profiles').select('id, username').in('id', ids)
    const names = new Map((authorProfiles ?? []).map(p => [p.id, p.username]))
    setAuthorsByPost(Object.fromEntries(rows.map(p => [
      p.id,
      (p.post_authors ?? []).map(a => names.get(a.user_id)).filter(Boolean),
    ])))
  }

  async function followBlog() {
    if (!user || !blogId) return
    const { error } = await supabase.from('blog_follows').insert({ follower_id: user.id, blog_id: blogId })
    if (!error) setFollowing(true)
  }

  async function unfollowBlog() {
    if (!user || !blogId) return
    const { error } = await supabase
      .from('blog_follows')
      .delete()
      .eq('follower_id', user.id)
      .eq('blog_id', blogId)
    if (!error) setFollowing(false)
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

  // Pinned posts (e.g. a trip overview) sit in a Featured section outside the
  // dated timeline/tags views — everything below groups only the rest.
  const pinnedPosts = useMemo(() => posts.filter(post => post.pinned), [posts])
  const timelinePosts = useMemo(() => posts.filter(post => !post.pinned), [posts])

  // Group posts by year for year separators
  const grouped = timelinePosts.reduce((acc, post) => {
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
    timelinePosts.forEach(post => (post.tags ?? []).forEach(tag => byId.set(tag.id, tag)))
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [timelinePosts])

  const taggedPosts = useMemo(() => {
    if (!selectedTagId) return []
    return timelinePosts
      .filter(post => post.tags?.some(tag => tag.id === selectedTagId))
      .sort((a, b) => a.title.localeCompare(b.title))
  }, [timelinePosts, selectedTagId])

  if (!blogLoading && !blog) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-950 text-slate-100 px-4">
        <div className="text-center">
          <p className="text-lg font-semibold mb-1">This blog doesn't exist</p>
          <p className="text-sm text-slate-500">No blog found at that address.</p>
        </div>
      </div>
    )
  }

  const canFollow = !!user && !!blogId && !isMember

  return (
    <div className="h-full pb-16 overflow-y-auto bg-slate-950 text-slate-100">
      {/* Header */}
      <div className="sticky top-0 bg-slate-950/90 backdrop-blur border-b border-slate-800 z-20 px-4 py-3 flex items-center gap-3">
        {isOwnerView && (
          <button
            onClick={() => navigate('/profile')}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <h1 className="font-bold text-white text-lg leading-tight">
            {blog?.name ?? 'Travel Blog'}
          </h1>
          <p className="text-xs text-slate-500">{timelinePosts.length} {timelinePosts.length === 1 ? 'trip' : 'trips'}</p>
        </div>
        {!isOwnerView && session === null && (
          <button
            onClick={() => navigate('/login')}
            className="shrink-0 text-xs font-medium text-indigo-300 hover:text-indigo-200 px-3 py-1.5 rounded-lg border border-slate-800"
          >
            Log in
          </button>
        )}
        {canFollow && (
          following ? (
            <button
              onClick={unfollowBlog}
              className="shrink-0 flex items-center gap-1 text-xs text-slate-400 hover:text-red-400 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-red-500/30 transition-colors"
            >
              <Check className="w-3.5 h-3.5" /> Following
            </button>
          ) : (
            <button
              onClick={followBlog}
              className="shrink-0 flex items-center gap-1 text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700"
            >
              <UserPlus className="w-3.5 h-3.5" /> Follow
            </button>
          )
        )}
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
          <button
            onClick={() => setViewMode('map')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              viewMode === 'map' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Map
          </button>
        </div>
      </div>

      {session === null && blogId && (
        <div className="max-w-screen-2xl mx-auto px-4 pt-4">
          <SubscribeForm blogId={blogId} />
        </div>
      )}

      {viewMode === 'map' ? (
        <div className="h-[70vh]">
          {pinsLoading ? (
            <div className="h-full flex items-center justify-center text-slate-500">Loading map…</div>
          ) : pins.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-500">No places pinned yet</div>
          ) : (
            <TravelMap pins={pins} blogPath={isOwnerView ? '/blog' : `/b/${blog?.slug}`} />
          )}
        </div>
      ) : (
        <div className="max-w-screen-2xl mx-auto px-4 py-10">
          {!loading && pinnedPosts.length > 0 && (
            <div className="mb-12">
              <p className="text-xs font-semibold tracking-wide text-indigo-400 uppercase mb-3">Featured</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {pinnedPosts.map(post => (
                  <div key={post.id} className={expandedId === post.id ? 'col-span-full' : ''}>
                    <PostCard
                      post={post}
                      authors={authorsByPost[post.id]}
                      href={postPath(blog.slug, post)}
                      isExpanded={expandedId === post.id}
                      isLinked={routerLocation.state?.expandPostId === post.id}
                      onToggle={() => setExpandedId(expandedId === post.id ? null : post.id)}
                      formatDate={formatDate}
                      tripDate={tripDate}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
          {loading ? (
            <div className="text-center py-16 text-slate-500">Loading…</div>
          ) : timelinePosts.length === 0 ? (
            <div className="text-center py-16 text-slate-500">
              <p className="text-lg mb-2">{pinnedPosts.length > 0 ? 'No dated trips yet' : 'No posts yet'}</p>
              {isOwnerView && <p className="text-sm">Head to the Post tab to write your first story.</p>}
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
                    <div key={post.id} className={expandedId === post.id ? 'col-span-full' : ''}>
                      <PostCard
                        post={post}
                        authors={authorsByPost[post.id]}
                        href={postPath(blog.slug, post)}
                        isExpanded={expandedId === post.id}
                        isLinked={routerLocation.state?.expandPostId === post.id}
                        onToggle={() => setExpandedId(expandedId === post.id ? null : post.id)}
                        formatDate={formatDate}
                        tripDate={tripDate}
                      />
                    </div>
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
                          <div className={`absolute left-4 md:left-1/2 top-6 w-3 h-3 rounded-full bg-indigo-400 ring-4 ring-slate-950 -translate-x-1/2 z-10 ${isExpanded ? 'md:hidden' : ''}`} />

                          {/* An opened post spans the full width; closed cards stay in their zigzag column. */}
                          <div className={`pl-9 md:pl-0 ${isExpanded ? 'md:col-span-2 md:col-start-1' : isLeft ? 'md:col-start-1' : 'md:col-start-2'}`}>
                            <PostCard
                              post={post}
                              authors={authorsByPost[post.id]}
                              href={postPath(blog.slug, post)}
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
      )}

      {/* Public readers get a quiet pointer to the full site; members see their own app instead. */}
      {!isOwnerView && (
        <footer className="border-t border-slate-900 py-8 text-center text-xs text-slate-600">
          Created on{' '}
          <Link to="/login" className="text-slate-400 hover:text-slate-200 underline underline-offset-2">
            {window.location.host}
          </Link>
        </footer>
      )}
    </div>
  )
}
