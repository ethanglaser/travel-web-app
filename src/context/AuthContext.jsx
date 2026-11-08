import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

const ACTIVE_BLOG_KEY = 'wandermap.activeBlogId'

function readActiveBlogId() {
  try { return localStorage.getItem(ACTIVE_BLOG_KEY) } catch { return null }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(null)
  // Blogs the user is an accepted member of, plus blogs they've been invited to.
  const [blogs, setBlogs] = useState([])
  const [invites, setInvites] = useState([])
  const [blogsLoaded, setBlogsLoaded] = useState(false)
  const [activeBlogId, setActiveBlogIdState] = useState(readActiveBlogId)

  const fetchBlogs = useCallback(async (userId) => {
    const { data } = await supabase
      .from('blog_members')
      .select('status, blogs(*)')
      .eq('user_id', userId)
      .order('created_at')
    const rows = (data ?? []).filter(r => r.blogs)
    setBlogs(rows.filter(r => r.status === 'accepted').map(r => r.blogs))
    setInvites(rows.filter(r => r.status === 'pending').map(r => r.blogs))
    setBlogsLoaded(true)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) { fetchProfile(session.user.id); fetchBlogs(session.user.id) }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) { fetchProfile(session.user.id); fetchBlogs(session.user.id) }
      else { setProfile(null); setBlogs([]); setInvites([]); setBlogsLoaded(false) }
    })

    return () => subscription.unsubscribe()
  }, [fetchBlogs])

  async function fetchProfile(userId) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
    setProfile(data)
  }

  function setActiveBlogId(id) {
    setActiveBlogIdState(id)
    try { localStorage.setItem(ACTIVE_BLOG_KEY, id) } catch { /* storage unavailable */ }
  }

  // Falls back to the first blog if the remembered one is gone (left, removed).
  const activeBlog = blogs.find(b => b.id === activeBlogId) ?? blogs[0] ?? null

  const value = {
    session,
    profile,
    setProfile,
    user: session?.user ?? null,
    blogs,
    invites,
    blogsLoaded,
    activeBlog,
    setActiveBlogId,
    refreshBlogs: () => (session ? fetchBlogs(session.user.id) : Promise.resolve()),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
