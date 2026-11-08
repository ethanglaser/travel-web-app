import { useState, useEffect } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import BlogView from '../components/blog/BlogView'

// /b/:slug — a blog's public page.
export default function PublicBlog() {
  const { slug } = useParams()
  return <BlogView slug={slug} />
}

// /u/:username — older links and profile lookups; forwards to that person's
// first blog so existing shared URLs keep working.
export function UserBlogRedirect() {
  const { username } = useParams()
  const [slug, setSlug] = useState(undefined)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { data: profile } = await supabase.from('profiles').select('id').eq('username', username).maybeSingle()
      if (!profile) { if (!cancelled) setSlug(null); return }
      const { data } = await supabase
        .from('blog_members')
        .select('blogs(slug)')
        .eq('user_id', profile.id)
        .eq('status', 'accepted')
        .order('created_at')
        .limit(1)
        .maybeSingle()
      if (!cancelled) setSlug(data?.blogs?.slug ?? null)
    })()
    return () => { cancelled = true }
  }, [username])

  if (slug === undefined) return null
  if (slug === null) return <BlogView slug="" />
  return <Navigate to={`/b/${slug}`} replace />
}
