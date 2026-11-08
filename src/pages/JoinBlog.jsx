import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import GlobeLoader from '../components/ui/GlobeLoader'

export const PENDING_INVITE_KEY = 'wandermap.pendingInvite'

// Landing page for a blog invite link. Signed-out visitors are sent to log in
// (which creates an account if they don't have one) and the token is
// remembered so they land back here afterwards.
export default function JoinBlog() {
  const { token } = useParams()
  const navigate = useNavigate()
  const { session, refreshBlogs, setActiveBlogId } = useAuth()
  const [invite, setInvite] = useState(undefined)
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    supabase.rpc('get_blog_invite', { p_token: token }).then(({ data }) => {
      setInvite(data?.[0] ?? null)
    })
  }, [token])

  function goToLogin() {
    try { localStorage.setItem(PENDING_INVITE_KEY, token) } catch { /* storage unavailable */ }
    navigate('/login')
  }

  async function join() {
    setJoining(true)
    setError(null)
    const { data: blog, error } = await supabase.rpc('accept_blog_invite', { p_token: token })
    if (error) {
      setError(error.message)
      setJoining(false)
      return
    }
    try { localStorage.removeItem(PENDING_INVITE_KEY) } catch { /* storage unavailable */ }
    await refreshBlogs()
    setActiveBlogId(blog.id)
    navigate('/post', { replace: true })
  }

  if (session === undefined || invite === undefined) return <GlobeLoader />

  const usable = invite?.valid

  return (
    <div className="h-full flex items-center justify-center bg-slate-950 text-slate-100 px-4">
      <div className="text-center max-w-sm">
        {!invite ? (
          <>
            <p className="text-lg font-semibold mb-1">Invite not found</p>
            <p className="text-sm text-slate-500">Check that you copied the whole link.</p>
          </>
        ) : !usable ? (
          <>
            <p className="text-lg font-semibold mb-1">This invite has expired</p>
            <p className="text-sm text-slate-500">Ask for a new link — each one works once.</p>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-500 mb-1">You've been invited to join</p>
            <p className="text-2xl font-bold mb-4">{invite.blog_name}</p>
            <p className="text-sm text-slate-400 mb-6">
              You'll be able to write posts, add photos and edit trips on this blog.
            </p>
            {session ? (
              <button
                onClick={join}
                disabled={joining}
                className="px-5 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
              >
                {joining ? 'Joining…' : 'Join this blog'}
              </button>
            ) : (
              <button
                onClick={goToLogin}
                className="px-5 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700"
              >
                Log in or sign up to join
              </button>
            )}
            {error && <p className="text-xs text-red-400 mt-3">{error}</p>}
          </>
        )}
      </div>
    </div>
  )
}
