import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { CheckCircle2, XCircle } from 'lucide-react'

export default function ConfirmSubscription() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [status, setStatus] = useState('pending') // pending | ok | error

  useEffect(() => {
    if (!token) { setStatus('error'); return }
    supabase.functions
      .invoke('manage-subscription', { body: { token, action: 'confirm' } })
      .then(({ error }) => setStatus(error ? 'error' : 'ok'))
  }, [token])

  return (
    <div className="h-full flex items-center justify-center bg-slate-950 text-slate-100 px-4">
      <div className="text-center max-w-sm">
        {status === 'pending' && <p className="text-slate-400">Confirming…</p>}
        {status === 'ok' && (
          <>
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
            <p className="text-lg font-semibold mb-1">Subscription confirmed</p>
            <p className="text-sm text-slate-500">You'll get an email whenever they publish a new post.</p>
          </>
        )}
        {status === 'error' && (
          <>
            <XCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
            <p className="text-lg font-semibold mb-1">Link invalid or expired</p>
            <p className="text-sm text-slate-500">This confirmation link may have already been used.</p>
          </>
        )}
        <Link to="/login" className="inline-block mt-6 text-sm text-indigo-300 hover:text-indigo-200">
          Go to Globe Spinners →
        </Link>
      </div>
    </div>
  )
}
