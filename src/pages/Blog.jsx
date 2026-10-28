import { useAuth } from '../context/AuthContext'
import BlogView from '../components/blog/BlogView'

export default function Blog() {
  const { user } = useAuth()
  return <BlogView userId={user.id} isOwnerView />
}
