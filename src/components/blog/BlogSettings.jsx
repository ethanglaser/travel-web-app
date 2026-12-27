import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { Link } from 'react-router-dom'
import ThemePicker from './ThemePicker'
import { Link2, Copy, Check, X, Plus, LogOut, ExternalLink } from 'lucide-react'

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,38}$/

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 39)
}

// Profile-page section for managing the blogs you belong to: rename, see who
// is on each, send invite links, leave, or start a new blog.
export default function BlogSettings() {
  const { blogs, invites, refreshBlogs, setActiveBlogId } = useAuth()
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState(null)

  async function createBlog(e) {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return
    setCreating(true)
    setError(null)
    // Slug from the name; add a short suffix if it's taken.
    let slug = slugify(name) || 'blog'
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await supabase.rpc('create_blog', { p_slug: slug, p_name: name })
      if (!error) {
        await refreshBlogs()
        setActiveBlogId(data.id)
        setNewName('')
        setCreating(false)
        return
      }
      if (error.code !== '23505') { setError(error.message); setCreating(false); return }
      slug = `${slugify(name).slice(0, 32)}-${Math.random().toString(36).slice(2, 6)}`
    }
    setError('Could not find a free address for that name — try another.')
    setCreating(false)
  }

  async function acceptLegacyInvite(blogId) {
    const { error } = await supabase
      .from('blog_members')
      .update({ status: 'accepted' })
      .eq('blog_id', blogId)
    if (error) setError(error.message)
    else await refreshBlogs()
  }

  return (
    <div className="mb-6">
      <h2 className="text-sm font-semibold text-gray-900 mb-2">Your blogs</h2>

      {invites.map(b => (
        <div key={b.id} className="flex items-center justify-between gap-3 bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-3 mb-2">
          <p className="text-sm text-indigo-900">Invited to <strong>{b.name}</strong></p>
          <button onClick={() => acceptLegacyInvite(b.id)} className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700">
            Accept
          </button>
        </div>
      ))}

      <div className="space-y-3">
        {blogs.map(blog => (
          <BlogCard key={blog.id} blog={blog} canLeave={blogs.length > 1} />
        ))}
      </div>

      <form onSubmit={createBlog} className="flex gap-2 mt-3">
        <input
          value={newName}
          onChange={e => setNewName(e.target.value)}
          placeholder="Start another blog…"
          className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={creating || !newName.trim()}
          className="shrink-0 flex items-center gap-1 px-3 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> Create
        </button>
      </form>
      {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
    </div>
  )
}

function BlogCard({ blog, canLeave }) {
  const { user, refreshBlogs } = useAuth()
  const [name, setName] = useState(blog.name)
  const [slug, setSlug] = useState(blog.slug)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [members, setMembers] = useState([])
  const [pendingInvites, setPendingInvites] = useState([])
  const [copiedToken, setCopiedToken] = useState(null)

  useEffect(() => { loadPeople() }, [blog.id])

  async function loadPeople() {
    const [{ data: memberRows }, { data: inviteRows }] = await Promise.all([
      supabase.from('blog_members').select('user_id').eq('blog_id', blog.id).eq('status', 'accepted'),
      supabase
        .from('blog_invites')
        .select('id, token, expires_at')
        .eq('blog_id', blog.id)
        .is('used_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false }),
    ])
    const ids = (memberRows ?? []).map(m => m.user_id)
    const { data: profiles } = ids.length
      ? await supabase.from('profiles').select('id, username').in('id', ids)
      : { data: [] }
    const names = new Map((profiles ?? []).map(p => [p.id, p.username]))
    setMembers(ids.map(id => ({ id, username: names.get(id) })))
    setPendingInvites(inviteRows ?? [])
  }

  async function save() {
    if (!SLUG_RE.test(slug)) {
      setError('Address can use lowercase letters, numbers and dashes only.')
      return
    }
    setSaving(true)
    setError(null)
    const { error } = await supabase.from('blogs').update({ name: name.trim() || blog.name, slug }).eq('id', blog.id)
    setSaving(false)
    if (error) setError(error.code === '23505' ? 'That address is taken.' : error.message)
    else await refreshBlogs()
  }

  async function createInvite() {
    const { error } = await supabase.from('blog_invites').insert({ blog_id: blog.id })
    if (error) setError(error.message)
    else loadPeople()
  }

  async function revokeInvite(id) {
    await supabase.from('blog_invites').delete().eq('id', id)
    loadPeople()
  }

  function inviteUrl(token) {
    return `${window.location.origin}/join/${token}`
  }

  async function copy(token) {
    try {
      await navigator.clipboard.writeText(inviteUrl(token))
      setCopiedToken(token)
      setTimeout(() => setCopiedToken(null), 2000)
    } catch {
      window.prompt('Copy this invite link:', inviteUrl(token))
    }
  }

  async function removeMember(userId) {
    const self = userId === user.id
    if (!confirm(self ? `Leave ${blog.name}?` : 'Remove this person from the blog?')) return
    const { error } = await supabase.from('blog_members').delete().eq('blog_id', blog.id).eq('user_id', userId)
    if (error) { setError(error.message); return }
    if (self) await refreshBlogs()
    else loadPeople()
  }

  const dirty = name !== blog.name || slug !== blog.slug

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-gray-600">Blog name</p>
          <Link to={`/b/${blog.slug}`} className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700">
            View blog <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
          aria-label="Blog name"
        />
        <p className="text-xs font-medium text-gray-600 pt-1">Web address (what you share)</p>
        <div className="flex items-center gap-1 text-xs text-gray-500">
          <span className="shrink-0">{window.location.host}/b/</span>
          <input
            value={slug}
            onChange={e => setSlug(e.target.value.toLowerCase())}
            className="flex-1 min-w-0 px-2 py-1 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            aria-label="Blog address"
          />
        </div>
        {dirty && (
          <button onClick={save} disabled={saving} className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 disabled:opacity-50">
            {saving ? 'Saving…' : 'Save'}
          </button>
        )}
      </div>

      <ThemePicker key={JSON.stringify(blog.theme ?? null)} blog={blog} />

      <div>
        <p className="text-xs font-medium text-gray-600 mb-1.5">Who can write on this blog</p>
        <div className="flex flex-wrap gap-1.5">
          {members.map(m => (
            <span key={m.id} className="inline-flex items-center gap-1 text-xs bg-gray-100 text-gray-700 pl-2.5 pr-1.5 py-1 rounded-full">
              {m.username ? `@${m.username}` : m.id === user.id ? 'You' : 'New member'}
              {(m.id !== user.id || canLeave) && (
                <button onClick={() => removeMember(m.id)} className="text-gray-400 hover:text-red-500" title={m.id === user.id ? 'Leave blog' : 'Remove'}>
                  {m.id === user.id ? <LogOut className="w-3 h-3" /> : <X className="w-3 h-3" />}
                </button>
              )}
            </span>
          ))}
        </div>
      </div>

      <Audience blogId={blog.id} />

      <div>
        <p className="text-xs font-medium text-gray-600 mb-1.5">Invite someone</p>
        {pendingInvites.map(inv => (
          <div key={inv.id} className="flex items-center gap-2 mb-1.5">
            <code className="flex-1 min-w-0 truncate text-[11px] bg-gray-50 border border-gray-200 rounded px-2 py-1 text-gray-600">
              {inviteUrl(inv.token)}
            </code>
            <button onClick={() => copy(inv.token)} className="shrink-0 text-gray-500 hover:text-indigo-600" title="Copy link">
              {copiedToken === inv.token ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            </button>
            <button onClick={() => revokeInvite(inv.id)} className="shrink-0 text-gray-400 hover:text-red-500" title="Cancel invite">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
        <button onClick={createInvite} className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-700">
          <Link2 className="w-3.5 h-3.5" /> Create invite link
        </button>
        <p className="text-[11px] text-gray-400 mt-1">
          Works for people without an account too. Each link can be used once and expires in 14 days.
        </p>
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}

// Who follows this blog: accounts that follow it, plus confirmed email
// subscribers. Only blog members can load this (enforced in the database).
function Audience({ blogId }) {
  const [rows, setRows] = useState(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    supabase.rpc('blog_audience', { p_blog: blogId }).then(({ data }) => {
      if (!cancelled) setRows(data ?? [])
    })
    return () => { cancelled = true }
  }, [blogId])

  if (rows === null) return null
  const followers = rows.filter(r => r.kind === 'follower')
  const emails = rows.filter(r => r.kind === 'email')

  return (
    <div>
      <button onClick={() => setOpen(o => !o)} className="text-left w-full">
        <p className="text-xs font-medium text-gray-600">
          Audience: {followers.length} follower{followers.length === 1 ? '' : 's'} · {emails.length} email subscriber{emails.length === 1 ? '' : 's'}
          <span className="text-indigo-600 ml-1">{open ? 'hide' : 'show who'}</span>
        </p>
      </button>
      {open && (
        <div className="mt-1.5 space-y-0.5">
          {rows.length === 0 && <p className="text-xs text-gray-400">Nobody yet.</p>}
          {rows.map((r, i) => (
            <p key={i} className="text-xs text-gray-600 flex justify-between gap-2">
              <span className="truncate">{r.label}</span>
              <span className="shrink-0 text-gray-400">{r.kind === 'follower' ? 'follows' : 'email'}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
