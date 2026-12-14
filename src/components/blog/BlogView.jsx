import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { ArrowLeft, UserPlus, Check } from 'lucide-react'
import PostCard from '../post/PostCard'
import SubscribeForm from './SubscribeForm'
import TravelMap from '../map/TravelMap'
import BlogHome from './BlogHome'
import HomeEditor from './HomeEditor'
import { fetchBlogPins } from '../../lib/pins'
import { postPath } from '../../lib/postPath'
import { themeStyle } from '../../lib/theme'
import { blogHome } from '../../lib/customDomain'

// Renders a blog's published posts, either as a member's own view of their
// active blog (isOwnerView, reached via /blog, `blog` passed in) or a public
// read-only view for any visitor — logged in or not — reached via /b/:slug.
export default function BlogView({ blog: ownBlog = null, slug, isOwnerView = false }) {
  const { session, user, blogs: myBlogs, refreshBlogs } = useAuth()
  const navigate = useNavigate()
  const routerLocation = useLocation()
  const [searchParams] = useSearchParams()
  const scrollRef = useRef(null)
  const [fetchedBlog, setFetchedBlog] = useState(null)
  const [blogLoading, setBlogLoading] = useState(!isOwnerView)
  const [authorsByPost, setAuthorsByPost] = useState({})
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState(null)
  const [editingHome, setEditingHome] = useState(false)
  const [following, setFollowing] = useState(false)
  const [pins, setPins] = useState([])
  const [pinsLoading, setPinsLoading] = useState(true)

  const blog = isOwnerView ? ownBlog : fetchedBlog
  const blogId = blog?.id
  const isMember = !!blogId && myBlogs.some(b => b.id === blogId)

  // Tab title: the blog's own name rather than the platform's.
  useEffect(() => {
    if (!blog?.name) return
    const previous = document.title
    document.title = blog.name
    return () => { document.title = previous }
  }, [blog?.name])

  // Which tab is showing lives in the URL (?view=timeline|map|tag&tag=<id>) so a
  // tab or tag list can be linked to and the back button works. Landing here
  // from a map pin means "open that post", which only exists on the timeline.
  const viewParam = searchParams.get('view')
  const selectedTagId = viewParam === 'tag' ? searchParams.get('tag') : null
  const view = routerLocation.state?.expandPostId
    ? 'timeline'
    : viewParam === 'timeline' || viewParam === 'map' || (viewParam === 'tag' && selectedTagId)
      ? viewParam
      : 'home'
  const tabHref = tab => (tab === 'home' ? '?' : `?view=${tab}`)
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

  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0)
  }, [view, selectedTagId])

  // Deep-link from a map pin: auto-expand and scroll to the linked post
  useEffect(() => {
    const expandPostId = routerLocation.state?.expandPostId
    if (!expandPostId || posts.length === 0) return
    // Pinned posts live on Home, not the timeline, so open them on their own page.
    const target = posts.find(p => p.id === expandPostId)
    if (target?.pinned && blog) {
      navigate(postPath(blog.slug, target), { replace: true })
      return
    }
    setExpandedId(expandPostId)
    const timer = setTimeout(() => {
      document.getElementById(`post-${expandPostId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 150)
    return () => clearTimeout(timer)
  }, [routerLocation.state, posts, blog, navigate])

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

  // Pinned posts are featured on Home instead of appearing in the dated timeline.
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

  // Tags actually in use on published posts (what can be pinned on Home).
  const allTags = useMemo(() => {
    const byId = new Map()
    posts.forEach(post => (post.tags ?? []).forEach(tag => byId.set(tag.id, tag)))
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [posts])

  // Home's pinned tags: the saved order, with each tag's chosen photo or, failing
  // that, the cover of its newest post that has one.
  const homeTags = useMemo(() => {
    const byId = new Map(allTags.map(t => [t.id, t]))
    return (blog?.pinned_tags ?? [])
      .filter(pt => byId.has(pt.tag_id))
      .map(pt => {
        const fallback = posts.find(p => p.thumbnail_url && p.tags?.some(t => t.id === pt.tag_id))
        return { ...byId.get(pt.tag_id), image: pt.image_url || fallback?.thumbnail_url || null }
      })
  }, [blog?.pinned_tags, allTags, posts])

  const pinnedPosts = useMemo(() => posts.filter(post => post.pinned), [posts])

  const selectedTag = allTags.find(t => t.id === selectedTagId)
  const taggedPosts = useMemo(() => {
    if (!selectedTagId) return []
    return posts
      .filter(post => post.tags?.some(tag => tag.id === selectedTagId))
      .sort((a, b) => new Date(tripDate(b)) - new Date(tripDate(a)))
  }, [posts, selectedTagId])

  // Called after the home editor saves: show the new cover/intro/pins right away.
  async function handleHomeSaved(changes) {
    setEditingHome(false)
    if (!isOwnerView) setFetchedBlog(b => ({ ...b, ...changes }))
    await Promise.all([refreshBlogs(), fetchPosts()])
  }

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
    <div ref={scrollRef} className="blog-theme h-full pb-16 overflow-y-auto bg-slate-950 text-slate-100" style={themeStyle(blog?.theme)}>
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
          <h1 className="font-bold text-slate-50 text-lg leading-tight">
            {blog?.name ?? 'Travel Blog'}
          </h1>
          <p className="text-xs text-slate-500">{posts.length} {posts.length === 1 ? 'trip' : 'trips'}</p>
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
          {[['home', 'Home'], ['timeline', 'Timeline'], ['map', 'Map']].map(([tab, label]) => {
            // A tag's post list is a step beyond Home, so Home stays lit there.
            const active = view === tab || (tab === 'home' && view === 'tag')
            return (
              <Link
                key={tab}
                to={tabHref(tab)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  active ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </Link>
            )
          })}
        </div>
      </div>

      {session === null && blogId && view !== 'home' && (
        <div className="max-w-screen-2xl mx-auto px-4 pt-4">
          <SubscribeForm blogId={blogId} />
        </div>
      )}

      {view === 'home' ? (
        <>
          {blog && !loading && (
            <BlogHome
              blog={blog}
              tags={homeTags}
              pinnedPosts={pinnedPosts}
              tagPath={tagId => `?view=tag&tag=${tagId}`}
              postHref={post => postPath(blog.slug, post)}
              canEdit={isMember}
              onEdit={() => setEditingHome(true)}
            />
          )}
          {loading && <div className="text-center py-16 text-slate-500">Loading…</div>}
          {session === null && blogId && (
            <div className="max-w-screen-2xl mx-auto px-4 pb-10">
              <SubscribeForm blogId={blogId} />
            </div>
          )}
        </>
      ) : view === 'map' ? (
        <div className="h-[70vh]">
          {pinsLoading ? (
            <div className="h-full flex items-center justify-center text-slate-500">Loading map…</div>
          ) : pins.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-500">No places pinned yet</div>
          ) : (
            <TravelMap pins={pins} blogPath={isOwnerView ? '/blog' : blogHome(blog?.slug)} />
          )}
        </div>
      ) : view === 'tag' ? (
        <div className="max-w-screen-2xl mx-auto px-4 py-10">
          <Link to="?" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 mb-4">
            <ArrowLeft className="w-3.5 h-3.5" /> Home
          </Link>
          {loading ? (
            <div className="text-center py-16 text-slate-500">Loading…</div>
          ) : (
            <>
              <h2 className="text-2xl font-bold text-slate-50 mb-6">{selectedTag?.name ?? 'Tag'}</h2>
              {taggedPosts.length === 0 ? (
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
            </>
          )}
        </div>
      ) : (
        <div className="max-w-screen-2xl mx-auto px-4 py-10">
          {loading ? (
            <div className="text-center py-16 text-slate-500">Loading…</div>
          ) : timelinePosts.length === 0 ? (
            <div className="text-center py-16 text-slate-500">
              <p className="text-lg mb-2">{posts.length > 0 ? 'No dated trips yet' : 'No posts yet'}</p>
              {isOwnerView && <p className="text-sm">Head to the Post tab to write your first story.</p>}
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

      {editingHome && blog && (
        <HomeEditor
          blog={blog}
          posts={posts}
          tags={allTags}
          onClose={() => setEditingHome(false)}
          onSaved={handleHomeSaved}
        />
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
