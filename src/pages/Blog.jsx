import { useAuth } from '../context/AuthContext'
import BlogView from '../components/blog/BlogView'

// The signed-in member's view of their active blog (reached via /blog).
export default function Blog() {
  const { activeBlog } = useAuth()
  return <BlogView blog={activeBlog} isOwnerView />
}
