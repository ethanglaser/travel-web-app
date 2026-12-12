import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'

const MAX = 2000

function timeAgo(iso) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso)) / 1000))
  if (s < 60) return 'just now'
  const units = [['d', 86400], ['h', 3600], ['m', 60]]
  for (const [u, n] of units) if (s >= n) return `${Math.floor(s / n)}${u} ago`
  return 'just now'
}

// Flat comment list under a post. Anyone can read; signed-in users can write.
// `blogId` lets blog members delete anyone's comment (RLS enforces it too).
export default function Comments({ postId, blogId }) {
  const { user, blogs } = useAuth()
  const [comments, setComments] = useState(null)
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const isMember = !!blogId && (blogs ?? []).some(b => b.id === blogId)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('post_comments')
      .select('id, user_id, body, created_at')
      .eq('post_id', postId)
      .order('created_at')
    if (error) { setComments([]); return }
    const ids = [...new Set((data ?? []).map(c => c.user_id))]
    const { data: profiles } = ids.length
      ? await supabase.from('profiles').select('id, username').in('id', ids)
      : { data: [] }
    const names = new Map((profiles ?? []).map(p => [p.id, p.username]))
    setComments((data ?? []).map(c => ({ ...c, username: names.get(c.user_id) })))
  }, [postId])

  useEffect(() => { load() }, [load])

  async function submit(e) {
    e.preventDefault()
    const text = body.trim()
    if (!text) return
    setSending(true)
    setError(null)
    const { error } = await supabase.from('post_comments').insert({ post_id: postId, body: text })
    setSending(false)
    if (error) { setError(error.message); return }
    setBody('')
    load()
  }

  async function remove(id) {
    if (!confirm('Delete this comment?')) return
    const { error } = await supabase.from('post_comments').delete().eq('id', id)
    if (error) setError(error.message)
    else setComments(cs => cs.filter(c => c.id !== id))
  }

  return (
    <section className="px-5 pb-6 pt-4 border-t border-slate-800" onClick={e => e.stopPropagation()}>
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-200 mb-3">
        <MessageCircle className="w-4 h-4" />
        {comments === null ? 'Comments' : `${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}`}
      </h3>

      <ul className="space-y-3">
        {(comments ?? []).map(c => (
          <li key={c.id} className="text-sm">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-300">{c.username ? `@${c.username}` : 'Someone'}</span>
              <span>{timeAgo(c.created_at)}</span>
              {(user?.id === c.user_id || isMember) && (
                <button onClick={() => remove(c.id)} className="ml-auto text-slate-500 hover:text-red-400" title="Delete comment">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-slate-300 whitespace-pre-wrap break-words mt-0.5">{c.body}</p>
          </li>
        ))}
      </ul>

      {user ? (
        <form onSubmit={submit} className="mt-4 space-y-2">
          <textarea
            value={body}
            onChange={e => setBody(e.target.value.slice(0, MAX))}
            rows={2}
            placeholder="Write a comment…"
            className="w-full rounded-lg bg-slate-900 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={sending || !body.trim()}
            className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {sending ? 'Posting…' : 'Comment'}
          </button>
        </form>
      ) : (
        <p className="mt-4 text-xs text-slate-500">
          <Link to="/login" className="text-indigo-400 underline">Log in</Link> to leave a comment.
        </p>
      )}
      {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
    </section>
  )
}
