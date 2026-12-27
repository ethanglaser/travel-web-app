import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Check } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'

const KINDS = [
  { value: 'ux', label: 'Something confusing or hard to use' },
  { value: 'feature', label: 'An idea or feature request' },
  { value: 'bug', label: 'Something broken' },
  { value: 'other', label: 'Something else' },
]

// A text button that opens a feedback form. Works logged out. Goes to the
// private inbox + the owner's email via the submit-feedback edge function.
export default function FeedbackButton({ label = 'Send feedback', className = '' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>{label}</button>
      {open && createPortal(<FeedbackModal onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

function FeedbackModal({ onClose }) {
  const { user } = useAuth() ?? {}
  const [kind, setKind] = useState('ux')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState(user?.email ?? '')
  const [website, setWebsite] = useState('') // honeypot, hidden from people
  const [status, setStatus] = useState('idle') // idle | sending | sent | error
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    if (!message.trim()) return
    setStatus('sending')
    setError('')
    const { error } = await supabase.functions.invoke('submit-feedback', {
      body: { kind, message, email, website, page_url: window.location.href },
    })
    if (error) { setError('Could not send that. Please try again in a bit.'); setStatus('error') }
    else setStatus('sent')
  }

  const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500'

  return (
    <div className="fixed inset-0 z-[1000] bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 text-left" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-gray-900">Feedback and ideas</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>

        {status === 'sent' ? (
          <div className="py-6 text-center space-y-3">
            <div className="mx-auto w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
              <Check className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-sm text-gray-700">Thanks! It went straight to the site owner.</p>
            <button onClick={onClose} className="text-sm text-indigo-600 hover:text-indigo-700">Close</button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">What is this about?</label>
              <select value={kind} onChange={e => setKind(e.target.value)} className={input}>
                {KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Tell us more</label>
              <textarea
                value={message}
                onChange={e => setMessage(e.target.value)}
                required
                rows={5}
                maxLength={5000}
                placeholder="What were you trying to do? What would make it better?"
                className={input}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Your email (optional, so we can reply)</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} className={input} />
            </div>
            {/* Honeypot: off-screen, not focusable. Bots fill it, people never see it. */}
            <input
              type="text"
              name="website"
              value={website}
              onChange={e => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
            />
            {error && <p className="text-xs text-red-500">{error}</p>}
            <button
              type="submit"
              disabled={status === 'sending' || !message.trim()}
              className="w-full bg-indigo-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {status === 'sending' ? 'Sending…' : 'Send'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
