import { useState, useEffect } from 'react'
import { useParams, Link, Navigate, useLocation } from 'react-router-dom'
import { ArrowLeft, MapPin, MapPinned, Link2, Check } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { postPath, postIdFromSlug } from '../lib/postPath'
import { blogHome } from '../lib/customDomain'
import PostContent from '../components/editor/PostContent'
import { themeStyle } from '../lib/theme'
import Comments from '../components/post/Comments'
import HighlightsMap from '../components/map/HighlightsMap'

// A single published post on its own page, reached via /b/:slug/:postSlug —
// for sharing one story without the rest of the timeline.
export default function PostPage() {
  const { postSlug } = useParams()
  const { pathname } = useLocation()
  const postId = postIdFromSlug(postSlug)
  const [state, setState] = useState({ loading: true, post: null, authors: [] })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!postId) return
    let cancelled = false
    ;(async () => {
      const { data: post } = await supabase
        .from('posts')
        .select('*, blogs(name, slug, theme), locations(name, date), highlights(*), post_tags(tags(id, name)), post_authors(user_id)')
        .eq('id', postId)
        .eq('status', 'published')
        .maybeSingle()
      let authors = []
      const ids = (post?.post_authors ?? []).map(a => a.user_id)
      if (ids.length > 0) {
        const { data: profiles } = await supabase.from('profiles').select('username').in('id', ids)
        authors = (profiles ?? []).map(p => p.username).filter(Boolean)
      }
      if (!cancelled) setState({ loading: false, post, authors })
    })()
    return () => { cancelled = true }
  }, [postId])

  const { loading, post, authors } = state

  useEffect(() => {
    if (!post?.title) return
    const previous = document.title
    document.title = `${post.title} · ${post.blogs?.name ?? ''}`.replace(/ · $/, '')
    return () => { document.title = previous }
  }, [post?.title, post?.blogs?.name])

  if (loading && postId) {
    return <div className="h-full flex items-center justify-center bg-slate-950 text-slate-500">Loading…</div>
  }

  if (!post) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-950 text-slate-100 px-4">
        <div className="text-center">
          <p className="text-lg font-semibold mb-1">This post doesn't exist</p>
          <p className="text-sm text-slate-500">It may have been unpublished, or the link is incomplete.</p>
        </div>
      </div>
    )
  }

  // Redirect old/renamed addresses to the current one.
  const canonical = postPath(post.blogs.slug, post)
  if (pathname !== canonical) return <Navigate to={canonical} replace />

  const dates = (post.locations ?? []).map(l => l.date).filter(Boolean).sort()
  const when = new Date(dates[0] || post.created_at).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric',
  })
  const tags = (post.post_tags ?? []).map(pt => pt.tags)

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link:', window.location.href)
    }
  }

  return (
    <div className="blog-theme h-full overflow-y-auto bg-slate-950 text-slate-100" style={themeStyle(post.blogs.theme)}>
      <div className="sticky top-0 bg-slate-950/90 backdrop-blur border-b border-slate-800 z-20 px-4 py-3 flex items-center gap-3">
        <Link
          to={blogHome(post.blogs.slug)}
          className="flex items-center gap-2 text-sm text-slate-300 hover:text-slate-50 min-w-0"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className="truncate">{post.blogs.name}</span>
        </Link>
        <button
          onClick={copyLink}
          className="ml-auto shrink-0 flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 px-3 py-1.5 rounded-lg border border-slate-800"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>

      <article className="max-w-screen-xl mx-auto px-4 py-8">
        {post.thumbnail_url && (
          <img src={post.thumbnail_url} alt={post.title} className="block mx-auto w-auto max-w-full rounded-2xl mb-6" style={{ maxHeight: '70vh' }} />
        )}

        <h1 className="text-3xl md:text-4xl font-bold text-slate-50">{post.title}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-sm text-slate-400">
          <span>{when}</span>
          {authors.length > 0 && <span>by {authors.map(a => `@${a}`).join(' & ')}</span>}
          {post.locations?.length > 0 && (
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> {post.locations.map(l => l.name).join(', ')}
            </span>
          )}
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {tags.map(tag => (
              <span key={tag.id} className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                {tag.name}
              </span>
            ))}
          </div>
        )}

        <PostContent
          content={post.content}
          className="mt-8 prose max-w-none
            [&_img]:rounded-lg [&_img]:max-w-full
            [&_a]:text-indigo-400 [&_a]:underline
            [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-500/40 [&_blockquote]:pl-3 [&_blockquote]:text-slate-400
          "
          emptyClassName="mt-8 text-slate-500 italic"
        />

        {post.highlights?.length > 0 && (
          <div className="mt-8">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-2">
              <MapPinned className="w-3.5 h-3.5" /> Highlights map
            </p>
            <HighlightsMap highlights={post.highlights} />
          </div>
        )}

        <div className="mt-10 max-w-[65ch] mx-auto [&>section]:px-0">
          <Comments postId={post.id} blogId={post.blog_id} />
        </div>
      </article>

      <footer className="border-t border-slate-900 py-8 text-center text-xs text-slate-600">
        Created on{' '}
        <Link to="/login" className="text-slate-400 hover:text-slate-200 underline underline-offset-2">
          {window.location.host}
        </Link>
      </footer>
    </div>
  )
}
