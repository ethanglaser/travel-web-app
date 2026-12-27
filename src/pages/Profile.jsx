import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import BlogSettings from '../components/blog/BlogSettings'
import FeedbackButton from '../components/feedback/FeedbackButton'
import Walkthrough from '../components/onboarding/Walkthrough'
import { MapPin, BookOpen, PenLine, LogOut, Edit3, Check, Mail } from 'lucide-react'

export default function Profile() {
  const { user, profile, setProfile, blogs, blogsLoaded } = useAuth()
  const [stats, setStats] = useState({ posts: 0, plans: 0, locations: 0 })
  const [showTour, setShowTour] = useState(false)
  const [editingUsername, setEditingUsername] = useState(false)
  const [username, setUsername] = useState('')
  const [bio, setBio] = useState('')
  const [editingBio, setEditingBio] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (profile) {
      setUsername(profile.username ?? '')
      setBio(profile.bio ?? '')
    }
  }, [profile])

  useEffect(() => {
    if (user && blogsLoaded) fetchStats()
  }, [user, blogsLoaded, blogs])

  async function fetchStats() {
    const blogIds = blogs.map(b => b.id)
    const [postsRes, plansRes, locsRes] = await Promise.all([
      supabase.from('posts').select('id', { count: 'exact', head: true }).in('blog_id', blogIds),
      supabase.from('plans').select('id', { count: 'exact' }).eq('user_id', user.id),
      supabase.from('locations').select('id, trips!inner(blog_id)', { count: 'exact', head: true }).in('trips.blog_id', blogIds),
    ])
    setStats({
      posts: postsRes.count ?? 0,
      plans: plansRes.count ?? 0,
      locations: locsRes.count ?? 0,
    })
  }

  async function saveUsername() {
    setSaving(true)
    const { data, error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, username, updated_at: new Date().toISOString() })
      .select()
      .single()
    if (!error && data) setProfile(data)
    setSaving(false)
    setEditingUsername(false)
  }

  async function saveBio() {
    setSaving(true)
    const { data, error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, bio, updated_at: new Date().toISOString() })
      .select()
      .single()
    if (!error && data) setProfile(data)
    setSaving(false)
    setEditingBio(false)
  }

  async function toggleNotify() {
    const next = !profile?.notify_on_follow_posts
    const { data, error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, notify_on_follow_posts: next, updated_at: new Date().toISOString() })
      .select()
      .single()
    if (!error && data) setProfile(data)
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  const initials = profile?.username?.[0]?.toUpperCase() ?? user?.email?.[0]?.toUpperCase() ?? '?'

  return (
    <div className="h-full pb-16 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-4">
        <div className="flex flex-col items-center py-6">
          <div className="w-20 h-20 rounded-full bg-indigo-600 flex items-center justify-center text-white text-3xl font-bold mb-3">
            {initials}
          </div>

          {editingUsername ? (
            <div className="flex items-center gap-2 mb-1">
              <input
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="username"
              />
              <button onClick={saveUsername} disabled={saving} className="text-indigo-600 hover:text-indigo-700">
                <Check className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-lg font-bold text-gray-900">
                {profile?.username ? `@${profile.username}` : 'Set username'}
              </span>
              <button onClick={() => setEditingUsername(true)} className="text-gray-400 hover:text-gray-600">
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <p className="text-sm text-gray-500">{user?.email}</p>

          {editingBio ? (
            <div className="flex flex-col items-center gap-2 mt-2 w-full max-w-xs">
              <textarea
                value={bio}
                onChange={e => setBio(e.target.value)}
                rows={3}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                placeholder="A short bio…"
              />
              <button onClick={saveBio} disabled={saving} className="text-sm bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 mt-2">
              <p className="text-sm text-gray-600 text-center max-w-xs">
                {profile?.bio ?? 'Add a bio'}
              </p>
              <button onClick={() => setEditingBio(true)} className="text-gray-400 hover:text-gray-600 shrink-0">
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { icon: PenLine, label: 'Posts', value: stats.posts },
            { icon: BookOpen, label: 'Plans', value: stats.plans },
            { icon: MapPin, label: 'Places', value: stats.locations },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-200 p-3 text-center">
              <Icon className="w-5 h-5 text-indigo-500 mx-auto mb-1" />
              <p className="text-2xl font-bold text-gray-900">{value}</p>
              <p className="text-xs text-gray-500">{label}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 bg-white rounded-xl border border-gray-200 px-4 py-3 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Mail className="w-4 h-4 text-indigo-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900">Email me new posts</p>
              <p className="text-xs text-gray-500">When someone you follow publishes</p>
            </div>
          </div>
          <button
            onClick={toggleNotify}
            role="switch"
            aria-checked={!!profile?.notify_on_follow_posts}
            className={`shrink-0 w-10 h-6 rounded-full transition-colors relative ${
              profile?.notify_on_follow_posts ? 'bg-indigo-600' : 'bg-gray-200'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                profile?.notify_on_follow_posts ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <BlogSettings />

        <div className="text-center mb-4 space-x-4">
          <button onClick={() => setShowTour(true)} className="text-sm text-indigo-600 hover:text-indigo-700 underline underline-offset-2">
            Take the tour
          </button>
          <FeedbackButton
            label="Send feedback or ideas"
            className="text-sm text-indigo-600 hover:text-indigo-700 underline underline-offset-2"
          />
        </div>

        {showTour && <Walkthrough onClose={() => setShowTour(false)} />}

        <button
          onClick={signOut}
          className="w-full flex items-center justify-center gap-2 py-3 border border-red-200 text-red-600 rounded-xl hover:bg-red-50 transition-colors text-sm font-medium"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </div>
  )
}
