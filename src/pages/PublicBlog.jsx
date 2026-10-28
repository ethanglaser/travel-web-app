import { useParams } from 'react-router-dom'
import BlogView from '../components/blog/BlogView'

export default function PublicBlog() {
  const { username } = useParams()
  return <BlogView username={username} />
}
