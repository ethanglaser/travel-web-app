import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronUp, MapPin, MapPinned, Compass, ExternalLink, Link2, Check } from 'lucide-react'
import PostContent from '../editor/PostContent'
import Comments from './Comments'
import HighlightsMap from '../map/HighlightsMap'

export default function PostCard({ post, authors = [], href, isExpanded, isLinked, onToggle, formatDate, tripDate }) {
  const [copied, setCopied] = useState(false)

  async function copyLink() {
    const url = `${window.location.origin}${href}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link:', url)
    }
  }

  return (
    <div
      id={`post-${post.id}`}
      className={`bg-slate-900 rounded-2xl border overflow-hidden transition-colors ${
        isLinked ? 'border-indigo-400 ring-2 ring-indigo-500/30' : 'border-slate-800'
      }`}
    >
      {isExpanded ? (
        post.thumbnail_url && (
          <img src={post.thumbnail_url} alt={post.title} className="block mx-auto w-auto max-w-full" style={{ maxHeight: '70vh' }} />
        )
      ) : post.thumbnail_url ? (
        <img src={post.thumbnail_url} alt={post.title} className="w-full h-48 object-cover" />
      ) : (
        <div className="w-full h-48 flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
          <Compass className="w-10 h-10 text-slate-600" />
        </div>
      )}

      <button
        className="w-full flex items-start justify-between gap-2 p-5 hover:bg-slate-800/50 text-left"
        onClick={onToggle}
      >
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-slate-50 text-lg truncate">{post.title}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1.5">
            <span className="text-xs text-slate-500">{formatDate(tripDate(post))}</span>
            {authors.length > 0 && (
              <span className="text-xs text-slate-400">by {authors.map(a => `@${a}`).join(' & ')}</span>
            )}
            {post.locations?.length > 0 && (
              <span className="flex items-center gap-1 text-xs text-slate-400">
                <MapPin className="w-3 h-3" />
                {post.locations.map(l => l.name).join(', ')}
              </span>
            )}
          </div>
          {post.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {post.tags.map(tag => (
                <span key={tag.id} className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                  {tag.name}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="shrink-0 mt-0.5 text-slate-500">
          {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </div>
      </button>

      {isExpanded && (
        <div className="border-t border-slate-800">
          {href && (
            <div className="flex items-center gap-4 px-5 pt-3 text-xs text-slate-400">
              <Link to={href} className="flex items-center gap-1.5 hover:text-slate-200">
                <ExternalLink className="w-3.5 h-3.5" /> Open on its own page
              </Link>
              <button onClick={copyLink} className="flex items-center gap-1.5 hover:text-slate-200">
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy link'}
              </button>
            </div>
          )}
          <PostContent
            content={post.content}
            blogId={post.blog_id}
            className="px-5 pb-6 pt-1 prose prose-sm max-w-none
              [&_img]:rounded-lg [&_img]:max-w-full
              [&_a]:text-indigo-400 [&_a]:underline
              [&_blockquote]:border-l-4 [&_blockquote]:border-indigo-500/40 [&_blockquote]:pl-3 [&_blockquote]:text-slate-400
            "
            emptyClassName="px-5 pb-6 pt-1 text-slate-500 italic"
          />
          {post.highlights?.length > 0 && (
            <div className="px-5 pb-6 pt-1">
              <p className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-2">
                <MapPinned className="w-3.5 h-3.5" /> Highlights map
              </p>
              <HighlightsMap highlights={post.highlights} />
            </div>
          )}
          <Comments postId={post.id} blogId={post.blog_id} />
        </div>
      )}
    </div>
  )
}
