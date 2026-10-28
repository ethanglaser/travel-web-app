import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Mail } from 'lucide-react'

export default function SubscribeForm({ bloggerId }) {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('idle') // idle | sending | sent | error

  async function handleSubmit(e) {
    e.preventDefault()
    if (!email.trim()) return
    setStatus('sending')
    const { error } = await supabase.functions.invoke('subscribe', {
      body: { blogger_id: bloggerId, email: email.trim() },
    })
    setStatus(error ? 'error' : 'sent')
  }

  if (status === 'sent') {
    return (
      <div className="flex items-center gap-2 text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
        <Mail className="w-4 h-4 shrink-0" />
        Check your inbox to confirm your subscription.
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        type="email"
        required
        value={email}
        onChange={e => setEmail(e.target.value)}
        placeholder="Get emailed on new posts…"
        className="flex-1 min-w-0 px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <button
        type="submit"
        disabled={status === 'sending'}
        className="shrink-0 px-3 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50"
      >
        {status === 'sending' ? 'Subscribing…' : 'Subscribe'}
      </button>
      {status === 'error' && (
        <span className="text-xs text-red-400 self-center">Something went wrong — try again.</span>
      )}
    </form>
  )
}
