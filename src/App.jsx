import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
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
    </div>
  )
}

function AppRoutes() {
  const { session } = useAuth()

  if (session === undefined) return <GlobeLoader />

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
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
