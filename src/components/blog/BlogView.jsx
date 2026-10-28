import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { ArrowLeft, UserPlus, Check } from 'lucide-react'
import PostCard from '../post/PostCard'
import SubscribeForm from './SubscribeForm'
import TravelMap from '../map/TravelMap'
import { fetchUserPins } from '../../lib/pins'

// Renders a user's published-post blog, either as the owner's own view
// (isOwnerView, reached via /blog) or a public read-only view for any
// visitor — logged in or not — reached via /u/:username.
export default function BlogView({ userId, username, isOwnerView = false }) {
  const { session, user, profile: myProfile } = useAuth()
  const navigate = useNavigate()
  const routerLocation = useLocation()
  const [profile, setProfile] = useState(isOwnerView ? myProfile : null)
  const [profileLoading, setProfileLoading] = useState(!isOwnerView)
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState(null)
  const [viewMode, setViewMode] = useState('timeline')
  const [selectedTagId, setSelectedTagId] = useState(null)
  const [following, setFollowing] = useState(false)
  const [pins, setPins] = useState([])
  const [pinsLoading, setPinsLoading] = useState(true)

  const targetUserId = isOwnerView ? userId : profile?.id
  // Upcoming/planned trips are only shown to the traveler themselves — a visitor
  // or follower only ever sees past (visited) pins, so this map can't be used to
  // tell when someone's going to be away from home.
  const canSeePlanned = isOwnerView || (!!user && user.id === targetUserId)

  useEffect(() => {
    if (isOwnerView) { setProfile(myProfile); return }
    if (!username) return
    let cancelled = false
    setProfileLoading(true)
    supabase.from('profiles').select('*').eq('username', username).maybeSingle().then(({ data }) => {
      if (!cancelled) {
        setProfile(data)
        setProfileLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [isOwnerView, username, myProfile])

  useEffect(() => {
    if (targetUserId) fetchPosts()
  }, [targetUserId])

  useEffect(() => {
    if (!targetUserId) return
    setPinsLoading(true)
    fetchUserPins(targetUserId).then(data => {
      setPins(canSeePlanned ? data : data.filter(p => p.status !== 'planned'))
      setPinsLoading(false)
    })
  }, [targetUserId, canSeePlanned])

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
    if (isOwnerView || !user || !targetUserId || user.id === targetUserId) return
    supabase
      .from('follows')
      .select('follower_id')
      .eq('follower_id', user.id)
      .eq('following_id', targetUserId)
      .maybeSingle()
      .then(({ data }) => setFollowing(!!data))
  }, [isOwnerView, user, targetUserId])

  async function fetchPosts() {
    setLoading(true)
    const { data } = await supabase
      .from('posts')
      .select('*, locations(name, date), highlights(*), post_tags(tags(id, name))')
      .eq('user_id', targetUserId)
      .eq('status', 'published')
    if (data) {
      const withTags = data.map(p => ({ ...p, tags: (p.post_tags ?? []).map(pt => pt.tags) }))
      setPosts(withTags.sort((a, b) => new Date(tripDate(b)) - new Date(tripDate(a))))
    }
    setLoading(false)
  }

  async function followUser() {
    if (!user || !targetUserId) return
    const { error } = await supabase.from('follows').insert({ follower_id: user.id, following_id: targetUserId })
    if (!error) setFollowing(true)
  }

  async function unfollowUser() {
    if (!user || !targetUserId) return
    const { error } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', user.id)
      .eq('following_id', targetUserId)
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

  if (!isOwnerView && !profileLoading && !profile) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-950 text-slate-100 px-4">
        <div className="text-center">
          <p className="text-lg font-semibold mb-1">This blog doesn't exist</p>
          <p className="text-sm text-slate-500">No user found with that username.</p>
        </div>
      </div>
    )
  }

  const isNonOwnerViewer = !isOwnerView && !!targetUserId && user?.id !== targetUserId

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
            {profile?.username ? `@${profile.username}'s Blog` : 'My Travel Blog'}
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
        {isNonOwnerViewer && (
          following ? (
            <button
              onClick={unfollowUser}
              className="shrink-0 flex items-center gap-1 text-xs text-slate-400 hover:text-red-400 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-red-500/30 transition-colors"
            >
              <Check className="w-3.5 h-3.5" /> Following
            </button>
          ) : (
            <button
              onClick={followUser}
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

      {!isOwnerView && session === null && targetUserId && (
        <div className="max-w-5xl mx-auto px-4 pt-4">
          <SubscribeForm bloggerId={targetUserId} />
        </div>
      )}

      {viewMode === 'map' ? (
        <div className="h-[70vh]">
          {pinsLoading ? (
            <div className="h-full flex items-center justify-center text-slate-500">Loading map…</div>
          ) : pins.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-500">No places pinned yet</div>
          ) : (
            <TravelMap pins={pins} blogPath={isOwnerView ? '/blog' : `/u/${profile?.username}`} />
          )}
        </div>
      ) : (
        <div className="max-w-5xl mx-auto px-4 py-10">
          {!loading && pinnedPosts.length > 0 && (
            <div className="mb-12">
              <p className="text-xs font-semibold tracking-wide text-indigo-400 uppercase mb-3">Featured</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {pinnedPosts.map(post => (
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
      )}
    </div>
  )
}
