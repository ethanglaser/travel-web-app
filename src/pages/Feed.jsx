import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { Heart, MapPin, UserPlus, Search } from 'lucide-react'

export default function Feed() {
  const { user, blogs } = useAuth()
  const navigate = useNavigate()
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [followedIds, setFollowedIds] = useState(new Set())

  useEffect(() => {
    if (user) fetchFeed()
  }, [user])

  async function fetchFeed() {
    // Blogs you follow
    const { data: follows } = await supabase
      .from('blog_follows')
      .select('blog_id')
      .eq('follower_id', user.id)

    const blogIds = follows?.map(f => f.blog_id) ?? []
    setFollowedIds(new Set(blogIds))

    if (blogIds.length === 0) {
      setPosts([])
      setLoading(false)
      return
    }

    const { data } = await supabase
      .from('posts')
      .select('*, blogs(name, slug), locations(name)')
      .in('blog_id', blogIds)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(50)

    if (data) setPosts(data)
    setLoading(false)
  }

  // Finds blogs by blog name/address, and by the username of anyone who writes on them,
  // so "follow Ethan" lands on the blog(s) he's part of.
  async function searchBlogs(e) {
    e.preventDefault()
    const q = searchQuery.trim()
    if (!q) return
    setSearching(true)

    const { data: byName } = await supabase
      .from('blogs')
      .select('id, name, slug')
      .or(`name.ilike.%${q}%,slug.ilike.%${q}%`)
      .limit(10)
    const found = new Map((byName ?? []).map(b => [b.id, b]))

    const { data: matchedProfiles } = await supabase
      .from('profiles')
      .select('id')
      .ilike('username', `%${q}%`)
      .limit(10)
    const profileIds = (matchedProfiles ?? []).map(p => p.id)
    if (profileIds.length > 0) {
      const { data: memberBlogs } = await supabase
        .from('blog_members')
        .select('blogs(id, name, slug)')
        .in('user_id', profileIds)
        .eq('status', 'accepted')
      for (const m of memberBlogs ?? []) if (m.blogs) found.set(m.blogs.id, m.blogs)
    }

    setSearchResults([...found.values()].filter(b => !blogs.some(mine => mine.id === b.id)))
    setSearching(false)
  }

  async function followBlog(blogId) {
    const { error } = await supabase.from('blog_follows').insert({ follower_id: user.id, blog_id: blogId })
    if (!error) {
      setSearchResults(prev => prev.filter(b => b.id !== blogId))
      fetchFeed()
    }
  }

  function formatDate(iso) {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  return (
    <div className="h-full pb-16 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-4">
        <h1 className="text-xl font-bold text-gray-900 mb-4">Feed</h1>

        {/* Search to follow users */}
        <form onSubmit={searchBlogs} className="flex gap-2 mb-4">
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Find blogs or travelers to follow…"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={searching}
            className="px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>

        {searchResults.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 mb-4 divide-y divide-gray-100">
            {searchResults.map(b => (
              <div key={b.id} className="flex items-center justify-between px-4 py-3">
                <button
                  onClick={() => navigate(`/b/${b.slug}`)}
                  className="flex items-center gap-3 text-left"
                >
                  <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-semibold text-sm">
                    {b.name?.[0]?.toUpperCase() ?? '?'}
                  </div>
                  <span className="text-sm font-medium text-gray-900 hover:text-indigo-600">{b.name}</span>
                </button>
                {followedIds.has(b.id) ? (
                  <span className="text-xs text-gray-400">Following</span>
                ) : (
                  <button
                    onClick={() => followBlog(b.id)}
                    className="flex items-center gap-1 text-xs bg-indigo-50 text-indigo-600 px-2 py-1 rounded-lg hover:bg-indigo-100"
                  >
                    <UserPlus className="w-3 h-3" /> Follow
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Feed posts */}
        {loading ? (
          <div className="text-center py-16 text-gray-400">Loading feed…</div>
        ) : posts.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-lg mb-2">Your feed is empty</p>
            <p className="text-sm">Search for travelers to follow above!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map(post => (
              <div key={post.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <button
                  onClick={() => navigate(`/b/${post.blogs?.slug}`)}
                  className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 text-left w-full hover:bg-gray-50"
                >
                  <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-semibold text-sm">
                    {post.blogs?.name?.[0]?.toUpperCase() ?? '?'}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{post.blogs?.name}</p>
                    <p className="text-xs text-gray-400">{formatDate(post.created_at)}</p>
                  </div>
                </button>
                <div className="px-4 py-3">
                  <h3 className="font-semibold text-gray-900">{post.title}</h3>
                  {post.locations?.length > 0 && (
                    <span className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                      <MapPin className="w-3 h-3" /> {post.locations.map(l => l.name).join(', ')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
