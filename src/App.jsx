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

function AppRoutes() {
  const { session } = useAuth()

  if (session === undefined) return <GlobeLoader />
  if (!session) return <LoginPage />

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

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
