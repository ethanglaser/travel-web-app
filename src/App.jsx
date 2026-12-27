import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import GlobeLoader from './components/ui/GlobeLoader'
import LoginPage from './components/auth/LoginPage'
import NavBar from './components/nav/NavBar'
import Home from './pages/Home'
import Post from './pages/Post'
import Plan from './pages/Plan'
import Feed from './pages/Feed'
import Profile from './pages/Profile'
import Blog from './pages/Blog'
import PublicBlog, { UserBlogRedirect } from './pages/PublicBlog'
import PostPage from './pages/PostPage'
import JoinBlog, { PENDING_INVITE_KEY } from './pages/JoinBlog'
import ConfirmSubscription from './pages/ConfirmSubscription'
import Unsubscribe from './pages/Unsubscribe'
import BlogView from './components/blog/BlogView'
import Walkthrough from './components/onboarding/Walkthrough'
import { supabase } from './lib/supabase'
import { resolveCustomDomainBlog, isPlatformHost, PLATFORM_ORIGIN } from './lib/customDomain'

// When logged out, '/' shows this site's own public blog instead of a login
// wall. Prefer VITE_OWNER_BLOG_SLUG; VITE_OWNER_USERNAME still works (it's
// forwarded to that user's first blog).
const OWNER_BLOG_SLUG = import.meta.env.VITE_OWNER_BLOG_SLUG
const OWNER_USERNAME = import.meta.env.VITE_OWNER_USERNAME
const OWNER_PATH = OWNER_BLOG_SLUG ? `/b/${OWNER_BLOG_SLUG}` : OWNER_USERNAME ? `/u/${OWNER_USERNAME}` : null

// Someone who followed an invite link, logged in, and was bounced back to '/'
// by the login flow gets sent on to finish joining.
function pendingInviteToken() {
  try { return localStorage.getItem(PENDING_INVITE_KEY) } catch { return null }
}

function AuthenticatedApp() {
  const { user, profile, setProfile } = useAuth()
  // walkthrough_done is false only for accounts created after the tour shipped
  // (existing accounts were marked done by the migration).
  const showTour = profile?.walkthrough_done === false

  async function finishTour() {
    setProfile(p => ({ ...p, walkthrough_done: true }))
    await supabase.from('profiles').update({ walkthrough_done: true }).eq('id', user.id)
  }

  return (
    <div className="h-full flex flex-col bg-gray-50">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/post" element={<Post />} />
        <Route path="/plan" element={<Plan />} />
        <Route path="/feed" element={<Feed />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <NavBar />
      {showTour && <Walkthrough onClose={finishTour} />}
    </div>
  )
}

// Editing pages live only on the platform. A blog's own domain is read-only
// (plus login, so readers can comment), so these paths send people over there.
const APP_PATHS = ['/post', '/plan', '/feed', '/profile', '/blog']

function GoToPlatform() {
  const { pathname, search } = useLocation()
  useEffect(() => { window.location.replace(`${PLATFORM_ORIGIN}${pathname}${search}`) }, [pathname, search])
  return <GlobeLoader />
}

// A blog served from its own domain: "/" is the blog, "/<post>" is a post, and
// the usual shared routes (login, invites, subscription links) keep working.
function CustomDomainRoutes({ blog }) {
  const { session } = useAuth()
  const { pathname } = useLocation()

  if (session === undefined) return <GlobeLoader />

  if (APP_PATHS.some(p => pathname === p || pathname.startsWith(`${p}/`))) {
    return <GoToPlatform />
  }

  return (
    <Routes>
      <Route path="/" element={<BlogView slug={blog.slug} />} />
      <Route path="/b/:slug" element={<PublicBlog />} />
      <Route path="/b/:slug/:postSlug" element={<PostPage />} />
      <Route path="/join/:token" element={<JoinBlog />} />
      <Route path="/confirm" element={<ConfirmSubscription />} />
      <Route path="/unsubscribe" element={<Unsubscribe />} />
      <Route path="/login" element={session ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/:postSlug" element={<PostPage />} />
    </Routes>
  )
}

// Looks up whether this host is a blog's own domain before anything renders.
function DomainGate({ children }) {
  const onPlatform = isPlatformHost()
  const [state, setState] = useState({ loading: !onPlatform, blog: null })

  useEffect(() => {
    if (onPlatform) return
    let cancelled = false
    resolveCustomDomainBlog().then(blog => { if (!cancelled) setState({ loading: false, blog }) })
    return () => { cancelled = true }
  }, [onPlatform])

  if (state.loading) return <GlobeLoader />
  return children(state.blog)
}

function AppRoutes({ domainBlog }) {
  const { session } = useAuth()

  if (session === undefined) return <GlobeLoader />
  if (domainBlog) return <CustomDomainRoutes blog={domainBlog} />

  return (
    <Routes>
      <Route path="/b/:slug" element={<PublicBlog />} />
      <Route path="/b/:slug/:postSlug" element={<PostPage />} />
      <Route path="/u/:username" element={<UserBlogRedirect />} />
      <Route path="/join/:token" element={<JoinBlog />} />
      <Route path="/confirm" element={<ConfirmSubscription />} />
      <Route path="/unsubscribe" element={<Unsubscribe />} />
      <Route path="/login" element={session ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route
        path="/*"
        element={
          session ? (
            pendingInviteToken() ? <Navigate to={`/join/${pendingInviteToken()}`} replace /> : <AuthenticatedApp />
          ) : OWNER_PATH ? (
            <Navigate to={OWNER_PATH} replace />
          ) : (
            <LoginPage />
          )
        }
      />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <DomainGate>
        {domainBlog => (
          <AuthProvider>
            <AppRoutes domainBlog={domainBlog} />
          </AuthProvider>
        )}
      </DomainGate>
    </BrowserRouter>
  )
}
