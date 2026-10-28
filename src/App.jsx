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
import PublicBlog from './pages/PublicBlog'
import ConfirmSubscription from './pages/ConfirmSubscription'
import Unsubscribe from './pages/Unsubscribe'

// When logged out, '/' shows this account's own public blog instead of a
// login wall — set once a username is chosen on the Profile page.
const OWNER_USERNAME = import.meta.env.VITE_OWNER_USERNAME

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
      <Route path="/u/:username" element={<PublicBlog />} />
      <Route path="/confirm" element={<ConfirmSubscription />} />
      <Route path="/unsubscribe" element={<Unsubscribe />} />
      <Route path="/login" element={session ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route
        path="/*"
        element={
          session ? (
            <AuthenticatedApp />
          ) : OWNER_USERNAME ? (
            <Navigate to={`/u/${OWNER_USERNAME}`} replace />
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
