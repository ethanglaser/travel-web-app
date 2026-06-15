import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import RichEditor from '../components/editor/RichEditor'
import { PlusCircle, MapPin, ChevronDown, ChevronUp, Trash2, Calendar } from 'lucide-react'

export default function Plan() {
  const { user } = useAuth()
  const [plans, setPlans] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [destination, setDestination] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [content, setContent] = useState(null)
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState(null)

  useEffect(() => {
    if (user) fetchPlans()
  }, [user])

  async function fetchPlans() {
    const { data } = await supabase
      .from('plans')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    if (data) setPlans(data)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)

    const { error } = await supabase.from('plans').insert({
      user_id: user.id,
      title,
      destination,
      start_date: startDate || null,
      end_date: endDate || null,
      content,
    })

    if (error) alert(error.message)
    else {
      setShowForm(false)
      setTitle(''); setDestination(''); setStartDate(''); setEndDate(''); setContent(null)
      fetchPlans()
    }
    setSaving(false)
  }

  async function deletePlan(planId) {
    if (!confirm('Delete this plan?')) return
    await supabase.from('plans').delete().eq('id', planId)
    setPlans(plans.filter(p => p.id !== planId))
  }

  function formatDateRange(start, end) {
    const fmt = d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    if (start && end) return `${fmt(start)} – ${fmt(end)}`
    if (start) return `From ${fmt(start)}`
    return null
  }

  return (
    <div className="h-full pb-16 overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold text-gray-900">Trip Plans</h1>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-1.5 bg-amber-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-amber-600 transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            New Plan
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-4 mb-4 space-y-3">
            <h2 className="font-semibold text-gray-900">Plan a trip</h2>

            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
              placeholder="Trip name (e.g. Paris 2025)"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />

            <input
              type="text"
              value={destination}
              onChange={e => setDestination(e.target.value)}
              placeholder="Destination"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Start date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">End date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <RichEditor
              content={content}
              onChange={setContent}
              placeholder="Research notes, itinerary, ideas…"
            />

            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 bg-amber-500 text-white text-sm rounded-lg hover:bg-amber-600 disabled:opacity-50">
                {saving ? 'Saving…' : 'Save Plan'}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {plans.length === 0 && !showForm && (
            <div className="text-center py-16 text-gray-400">
              <p className="text-lg mb-2">No plans yet</p>
              <p className="text-sm">Start planning your next adventure!</p>
            </div>
          )}
          {plans.map(plan => (
            <div key={plan.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div
                className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50"
                onClick={() => setExpandedId(expandedId === plan.id ? null : plan.id)}
              >
                <div>
                  <h3 className="font-semibold text-gray-900">{plan.title}</h3>
                  <div className="flex items-center gap-3 mt-0.5">
                    {plan.destination && (
                      <span className="flex items-center gap-1 text-xs text-gray-500">
                        <MapPin className="w-3 h-3" /> {plan.destination}
                      </span>
                    )}
                    {(plan.start_date || plan.end_date) && (
                      <span className="flex items-center gap-1 text-xs text-amber-600">
                        <Calendar className="w-3 h-3" />
                        {formatDateRange(plan.start_date, plan.end_date)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={e => { e.stopPropagation(); deletePlan(plan.id) }} className="p-1 text-gray-400 hover:text-red-500">
                    <Trash2 className="w-4 h-4" />
                  </button>
                  {expandedId === plan.id ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                </div>
              </div>
              {expandedId === plan.id && plan.content && (
                <div className="px-4 pb-4 prose prose-sm max-w-none border-t border-gray-100 pt-3">
                  Plan content loaded.
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
