import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import RichEditor from '../components/editor/RichEditor'
import StopCard from '../components/plan/StopCard'
import TransferRow from '../components/plan/TransferRow'
import { formatCostRange, sumBudgetItems, itemCostBounds } from '../lib/formatCurrency'
import { DEFAULT_BUDGET_CATEGORIES } from '../lib/planCategories'
import { stopDays } from '../lib/stopDays'
import { PlusCircle, ChevronDown, ChevronUp, Trash2, Calendar, Users, Sparkles } from 'lucide-react'

function sortPlan(plan) {
  const stops = [...(plan.plan_stops ?? [])]
    .sort((a, b) => a.order_index - b.order_index)
    .map(s => ({
      ...s,
      plan_budget_items: [...(s.plan_budget_items ?? [])].sort((a, b) => a.order_index - b.order_index),
      highlights: [...(s.highlights ?? [])].sort((a, b) => a.order_index - b.order_index),
      transfer: (s.plan_transfers ?? [])[0] ?? null,
    }))
  return { ...plan, plan_stops: stops }
}

function planTotal(plan) {
  return (plan.plan_stops ?? []).reduce((acc, s) => {
    const days = stopDays(s)
    const { min, max } = sumBudgetItems(s.plan_budget_items ?? [], { days, travelers: plan.travelers })
    const t = s.transfer ? itemCostBounds(s.transfer, { travelers: plan.travelers }) : { min: 0, max: 0 }
    return { min: acc.min + min + t.min, max: acc.max + max + t.max }
  }, { min: 0, max: 0 })
}

function planDateRange(plan) {
  const dates = (plan.plan_stops ?? []).flatMap(s => [s.start_date, s.end_date]).filter(Boolean).sort()
  if (dates.length === 0) return null
  const fmt = d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return dates.length > 1 ? `${fmt(dates[0])} – ${fmt(dates[dates.length - 1])}` : fmt(dates[0])
}

export default function Plan() {
  const { user } = useAuth()
  const [plans, setPlans] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [travelers, setTravelers] = useState(1)
  const [aiDescription, setAiDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState(null)
  const [overviewOpenId, setOverviewOpenId] = useState(null)
  const [draggedStopId, setDraggedStopId] = useState(null)
  const [dragOverStopId, setDragOverStopId] = useState(null)
  const [aiReview, setAiReview] = useState({})
  const [aiReviewLoadingId, setAiReviewLoadingId] = useState(null)

  useEffect(() => {
    if (user) fetchPlans()
  }, [user])

  async function fetchPlans() {
    const { data, error } = await supabase
      .from('plans')
      .select('*, plan_stops(*, locations(name, latitude, longitude), plan_budget_items(*), highlights(*), plan_transfers(*))')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    if (error) console.error('fetchPlans failed:', error)
    if (data) setPlans(data.map(sortPlan))
  }

  function updatePlanState(planId, fn) {
    setPlans(prev => prev.map(p => (p.id === planId ? fn(p) : p)))
  }

  async function handleCreatePlan(e) {
    e.preventDefault()
    setSaving(true)

    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .insert({ user_id: user.id, title, status: 'planned' })
      .select()
      .single()
    if (tripError) { alert(tripError.message); setSaving(false); return }

    const { data: newPlan, error } = await supabase.from('plans')
      .insert({ user_id: user.id, title, trip_id: trip.id, travelers })
      .select()
      .single()
    if (error) { alert(error.message); setSaving(false); return }

    if (aiDescription.trim()) {
      await generateDraftStops(newPlan, aiDescription.trim())
    }

    setShowForm(false); setTitle(''); setTravelers(1); setAiDescription('')
    await fetchPlans()
    setExpandedId(newPlan.id)
    setSaving(false)
  }

  function textToTiptapDoc(text) {
    if (!text) return null
    return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] }
  }

  function extractPlainText(doc) {
    if (!doc) return ''
    if (typeof doc === 'string') return doc
    let text = ''
    function walk(node) {
      if (!node) return
      if (node.text) text += node.text
      if (node.content) node.content.forEach(walk)
      if (node.type === 'paragraph') text += '\n'
    }
    walk(doc)
    return text.trim()
  }

  async function generateDraftStops(plan, description) {
    const { data, error } = await supabase.functions.invoke('ai-plan-assist', {
      body: { mode: 'generate', description, travelers: plan.travelers },
    })
    if (error) { alert(error.message ?? 'AI generation failed'); return }
    if (data?.error) { alert(data.error); return }

    const stops = data?.stops ?? []
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i]
      const { data: stopRow, error: stopError } = await supabase
        .from('plan_stops')
        .insert({
          plan_id: plan.id, name: s.name, order_index: i,
          duration_days: s.duration_days ?? null, notes: textToTiptapDoc(s.notes),
        })
        .select()
        .single()
      if (stopError) { console.error(stopError); continue }

      const items = (s.budget_items ?? []).map((it, j) => ({
        stop_id: stopRow.id, category: it.category, description: it.description,
        cost: Number(it.cost) || 0, per_person: !!it.per_person, per_day: !!it.per_day, order_index: j,
      }))
      if (items.length) await supabase.from('plan_budget_items').insert(items)
    }
  }

  async function requestAiReview(plan) {
    setAiReviewLoadingId(plan.id)
    try {
      const summary = {
        title: plan.title,
        travelers: plan.travelers,
        stops: plan.plan_stops.map(s => ({
          name: s.name, start_date: s.start_date, end_date: s.end_date,
          notes: extractPlainText(s.notes),
          budget_items: (s.plan_budget_items ?? []).map(it => ({
            category: it.category, cost: it.cost, cost_max: it.cost_max,
            per_person: it.per_person, per_day: it.per_day,
          })),
        })),
      }
      const { data, error } = await supabase.functions.invoke('ai-plan-assist', {
        body: { mode: 'review', plan: summary },
      })
      if (error) { alert(error.message ?? 'AI review failed'); return }
      if (data?.error) { alert(data.error); return }
      setAiReview(prev => ({ ...prev, [plan.id]: data.review }))
    } finally {
      setAiReviewLoadingId(null)
    }
  }

  async function deletePlan(plan) {
    if (!confirm('Delete this plan?')) return
    await supabase.from('plans').delete().eq('id', plan.id)
    if (plan.trip_id) await supabase.from('trips').delete().eq('id', plan.trip_id)
    setPlans(plans.filter(p => p.id !== plan.id))
  }

  async function updateOverview(plan, content) {
    updatePlanState(plan.id, p => ({ ...p, content }))
    await supabase.from('plans').update({ content }).eq('id', plan.id)
  }

  async function updateTravelers(plan, value) {
    updatePlanState(plan.id, p => ({ ...p, travelers: value }))
    await supabase.from('plans').update({ travelers: value }).eq('id', plan.id)
  }

  async function addStop(plan) {
    const order_index = plan.plan_stops.length
    const { data: stop, error } = await supabase
      .from('plan_stops')
      .insert({ plan_id: plan.id, name: '', order_index })
      .select()
      .single()
    if (error) { alert(error.message); return }

    const defaultItems = DEFAULT_BUDGET_CATEGORIES.map((category, i) => ({
      stop_id: stop.id, category, order_index: i,
    }))
    const { data: items } = await supabase.from('plan_budget_items').insert(defaultItems).select()

    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: [...p.plan_stops, { ...stop, locations: null, plan_budget_items: items ?? [], highlights: [], transfer: null }],
    }))
  }

  async function updateStop(plan, stopId, fields) {
    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId ? { ...s, ...fields } : s)),
    }))
    await supabase.from('plan_stops').update(fields).eq('id', stopId)
  }

  async function deleteStop(plan, stop) {
    if (!confirm('Delete this stop?')) return
    await supabase.from('plan_stops').delete().eq('id', stop.id)
    if (stop.location_id) await supabase.from('locations').delete().eq('id', stop.location_id)
    updatePlanState(plan.id, p => ({ ...p, plan_stops: p.plan_stops.filter(s => s.id !== stop.id) }))
  }

  async function moveStop(plan, stopId, direction) {
    const stops = [...plan.plan_stops]
    const idx = stops.findIndex(s => s.id === stopId)
    const swapIdx = idx + direction
    if (swapIdx < 0 || swapIdx >= stops.length) return

    const temp = stops[idx]
    stops[idx] = stops[swapIdx]
    stops[swapIdx] = temp
    const reindexed = stops.map((s, i) => ({ ...s, order_index: i }))

    updatePlanState(plan.id, p => ({ ...p, plan_stops: reindexed }))
    await Promise.all(reindexed.map(s => supabase.from('plan_stops').update({ order_index: s.order_index }).eq('id', s.id)))
  }

  async function reorderStops(plan, draggedId, targetId) {
    if (!draggedId || draggedId === targetId) return
    const stops = [...plan.plan_stops]
    const fromIdx = stops.findIndex(s => s.id === draggedId)
    const toIdx = stops.findIndex(s => s.id === targetId)
    if (fromIdx === -1 || toIdx === -1) return

    const [moved] = stops.splice(fromIdx, 1)
    stops.splice(toIdx, 0, moved)
    const reindexed = stops.map((s, i) => ({ ...s, order_index: i }))

    updatePlanState(plan.id, p => ({ ...p, plan_stops: reindexed }))
    await Promise.all(reindexed.map(s => supabase.from('plan_stops').update({ order_index: s.order_index }).eq('id', s.id)))
  }

  async function setStopLocation(plan, stopId, loc) {
    const stop = plan.plan_stops.find(s => s.id === stopId)
    const { data, error } = await supabase
      .from('locations')
      .insert({ trip_id: plan.trip_id, name: loc.name, latitude: loc.latitude, longitude: loc.longitude, date: stop?.start_date ?? null })
      .select()
      .single()
    if (error) { alert(error.message); return }

    await supabase.from('plan_stops').update({ location_id: data.id }).eq('id', stopId)
    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s =>
        s.id === stopId ? { ...s, location_id: data.id, locations: { name: data.name, latitude: data.latitude, longitude: data.longitude } } : s
      ),
    }))
  }

  async function clearStopLocation(plan, stopId) {
    const stop = plan.plan_stops.find(s => s.id === stopId)
    if (stop?.location_id) await supabase.from('locations').delete().eq('id', stop.location_id)
    await supabase.from('plan_stops').update({ location_id: null }).eq('id', stopId)
    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId ? { ...s, location_id: null, locations: null } : s)),
    }))
  }

  async function addHighlight(plan, stopId, loc) {
    const stop = plan.plan_stops.find(s => s.id === stopId)
    const order_index = stop.highlights.length
    const { data, error } = await supabase
      .from('highlights')
      .insert({ stop_id: stopId, name: loc.name, latitude: loc.latitude, longitude: loc.longitude, kind: loc.kind ?? 'sight', order_index })
      .select()
      .single()
    if (error) { alert(error.message); return }

    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId ? { ...s, highlights: [...s.highlights, data] } : s)),
    }))
  }

  async function addDivider(plan, stopId) {
    const stop = plan.plan_stops.find(s => s.id === stopId)
    const order_index = stop.highlights.length
    const { data, error } = await supabase
      .from('highlights')
      .insert({ stop_id: stopId, name: 'Divider', kind: 'divider', order_index })
      .select()
      .single()
    if (error) { alert(error.message); return }

    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId ? { ...s, highlights: [...s.highlights, data] } : s)),
    }))
  }

  async function reorderHighlights(plan, stopId, draggedId, targetId) {
    if (!draggedId || draggedId === targetId) return
    const stop = plan.plan_stops.find(s => s.id === stopId)
    const highlights = [...stop.highlights]
    const fromIdx = highlights.findIndex(h => h.id === draggedId)
    const toIdx = highlights.findIndex(h => h.id === targetId)
    if (fromIdx === -1 || toIdx === -1) return

    const [moved] = highlights.splice(fromIdx, 1)
    highlights.splice(toIdx, 0, moved)
    const reindexed = highlights.map((h, i) => ({ ...h, order_index: i }))

    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId ? { ...s, highlights: reindexed } : s)),
    }))
    await Promise.all(reindexed.map(h => supabase.from('highlights').update({ order_index: h.order_index }).eq('id', h.id)))
  }

  async function updateHighlight(plan, stopId, highlightId, fields) {
    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId
        ? { ...s, highlights: s.highlights.map(h => (h.id === highlightId ? { ...h, ...fields } : h)) }
        : s)),
    }))
    const { error } = await supabase.from('highlights').update(fields).eq('id', highlightId)
    if (error) alert(error.message)
  }

  async function removeHighlight(plan, stopId, highlightId) {
    await supabase.from('highlights').delete().eq('id', highlightId)
    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId ? { ...s, highlights: s.highlights.filter(h => h.id !== highlightId) } : s)),
    }))
  }

  async function setTransfer(plan, stopId, fields) {
    const cleaned = { ...fields, cost: Number(fields.cost) || 0 }
    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId ? { ...s, transfer: { ...s.transfer, ...cleaned } } : s)),
    }))
    const { data, error } = await supabase
      .from('plan_transfers')
      .upsert({ from_stop_id: stopId, ...cleaned }, { onConflict: 'from_stop_id' })
      .select()
      .single()
    if (error) { alert(error.message); return }
    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId ? { ...s, transfer: data } : s)),
    }))
  }

  async function removeTransfer(plan, stopId) {
    await supabase.from('plan_transfers').delete().eq('from_stop_id', stopId)
    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId ? { ...s, transfer: null } : s)),
    }))
  }

  async function addBudgetItem(plan, stopId) {
    const stop = plan.plan_stops.find(s => s.id === stopId)
    const order_index = stop.plan_budget_items.length
    const { data, error } = await supabase
      .from('plan_budget_items')
      .insert({ stop_id: stopId, category: 'Misc', order_index })
      .select()
      .single()
    if (error) { alert(error.message); return }

    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId ? { ...s, plan_budget_items: [...s.plan_budget_items, data] } : s)),
    }))
  }

  async function updateBudgetItem(plan, itemId, fields) {
    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => ({
        ...s,
        plan_budget_items: s.plan_budget_items.map(i => (i.id === itemId ? { ...i, ...fields } : i)),
      })),
    }))
    await supabase.from('plan_budget_items').update(fields).eq('id', itemId)
  }

  async function removeBudgetItem(plan, stopId, itemId) {
    await supabase.from('plan_budget_items').delete().eq('id', itemId)
    updatePlanState(plan.id, p => ({
      ...p,
      plan_stops: p.plan_stops.map(s => (s.id === stopId ? { ...s, plan_budget_items: s.plan_budget_items.filter(i => i.id !== itemId) } : s)),
    }))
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
          <form onSubmit={handleCreatePlan} className="bg-white rounded-xl border border-gray-200 p-4 mb-4 space-y-3">
            <h2 className="font-semibold text-gray-900">Plan a trip</h2>

            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
              placeholder="Trip name (e.g. Ireland 2025)"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />

            <label className="flex items-center gap-2 text-sm text-gray-600">
              <Users className="w-4 h-4 text-gray-400" /> Travelers
              <input
                type="number"
                min="1"
                value={travelers}
                onChange={e => setTravelers(Number(e.target.value) || 1)}
                className="w-16 px-2 py-1 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>

            <label className="block text-sm text-gray-600">
              <span className="flex items-center gap-1.5 mb-1">
                <Sparkles className="w-4 h-4 text-amber-500" /> Describe your trip for an AI draft (optional)
              </span>
              <textarea
                value={aiDescription}
                onChange={e => setAiDescription(e.target.value)}
                rows={2}
                placeholder="e.g. 10 days in Japan, mix of cities and nature, moderate budget"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>

            <p className="text-xs text-gray-400">Add destinations and budgets once the plan is created.</p>

            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 bg-amber-500 text-white text-sm rounded-lg hover:bg-amber-600 disabled:opacity-50">
                {saving ? (aiDescription.trim() ? 'Generating draft…' : 'Saving…') : 'Create Plan'}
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
          {plans.map(plan => {
            const isExpanded = expandedId === plan.id
            const dateRange = planDateRange(plan)
            return (
              <div key={plan.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50"
                  onClick={() => setExpandedId(isExpanded ? null : plan.id)}
                >
                  <div className="min-w-0 flex-1 pr-2">
                    <h3 className="font-semibold text-gray-900 truncate">{plan.title}</h3>
                    <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                      <span className="text-xs text-gray-500">
                        {plan.plan_stops?.length ?? 0} stop{plan.plan_stops?.length === 1 ? '' : 's'}
                      </span>
                      {dateRange && (
                        <span className="flex items-center gap-1 text-xs text-amber-600">
                          <Calendar className="w-3 h-3" /> {dateRange}
                        </span>
                      )}
                      <span className="text-xs font-medium text-gray-700">
                        {formatCostRange(planTotal(plan).min, planTotal(plan).max, 'USD')} total
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={e => { e.stopPropagation(); deletePlan(plan) }} className="p-1 text-gray-400 hover:text-red-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-3">
                    <label className="flex items-center gap-2 text-sm text-gray-600">
                      <Users className="w-4 h-4 text-gray-400" /> Travelers
                      <input
                        type="number"
                        min="1"
                        value={plan.travelers}
                        onChange={e => updateTravelers(plan, Number(e.target.value) || 1)}
                        className="w-16 px-2 py-1 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => setOverviewOpenId(overviewOpenId === plan.id ? null : plan.id)}
                      className="flex items-center gap-1 text-xs text-gray-500 hover:text-amber-600"
                    >
                      {overviewOpenId === plan.id ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      Overview notes
                    </button>
                    {overviewOpenId === plan.id && (
                      <RichEditor content={plan.content} onChange={c => updateOverview(plan, c)} placeholder="High-level trip ideas, flights, links…" />
                    )}

                    <div>
                      <button
                        type="button"
                        onClick={() => requestAiReview(plan)}
                        disabled={aiReviewLoadingId === plan.id || (plan.plan_stops?.length ?? 0) === 0}
                        className="flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200 disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {aiReviewLoadingId === plan.id ? 'Reviewing…' : 'AI Review'}
                      </button>
                      {aiReview[plan.id] && (
                        <div className="mt-2 bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-gray-700 whitespace-pre-wrap relative">
                          <button
                            type="button"
                            onClick={() => setAiReview(prev => { const next = { ...prev }; delete next[plan.id]; return next })}
                            className="absolute top-2 right-2 text-xs text-gray-400 hover:text-gray-600"
                          >
                            Dismiss
                          </button>
                          {aiReview[plan.id]}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      {plan.plan_stops.map((stop, i) => (
                        <div
                          key={stop.id}
                          className="space-y-2"
                          onDragOver={e => { e.preventDefault(); if (draggedStopId && draggedStopId !== stop.id) setDragOverStopId(stop.id) }}
                          onDragLeave={() => setDragOverStopId(prev => (prev === stop.id ? null : prev))}
                          onDrop={e => { e.preventDefault(); reorderStops(plan, draggedStopId, stop.id); setDraggedStopId(null); setDragOverStopId(null) }}
                        >
                          <StopCard
                            stop={stop}
                            isFirst={i === 0}
                            isLast={i === plan.plan_stops.length - 1}
                            travelers={plan.travelers}
                            isDragging={draggedStopId === stop.id}
                            isDragOver={dragOverStopId === stop.id}
                            onUpdate={(stopId, fields) => updateStop(plan, stopId, fields)}
                            onDelete={() => deleteStop(plan, stop)}
                            onMove={(stopId, dir) => moveStop(plan, stopId, dir)}
                            onSetLocation={(stopId, loc) => setStopLocation(plan, stopId, loc)}
                            onClearLocation={stopId => clearStopLocation(plan, stopId)}
                            onAddBudgetItem={stopId => addBudgetItem(plan, stopId)}
                            onUpdateBudgetItem={(itemId, fields) => updateBudgetItem(plan, itemId, fields)}
                            onRemoveBudgetItem={itemId => removeBudgetItem(plan, stop.id, itemId)}
                            onAddHighlight={(stopId, loc) => addHighlight(plan, stopId, loc)}
                            onAddDivider={stopId => addDivider(plan, stopId)}
                            onReorderHighlight={(stopId, draggedId, targetId) => reorderHighlights(plan, stopId, draggedId, targetId)}
                            onUpdateHighlight={(stopId, id, fields) => updateHighlight(plan, stopId, id, fields)}
                            onRemoveHighlight={(stopId, id) => removeHighlight(plan, stopId, id)}
                            onDragHandleStart={() => setDraggedStopId(stop.id)}
                            onDragHandleEnd={() => { setDraggedStopId(null); setDragOverStopId(null) }}
                          />
                          {i < plan.plan_stops.length - 1 && (
                            <TransferRow
                              transfer={stop.transfer}
                              toName={plan.plan_stops[i + 1]?.name}
                              travelers={plan.travelers}
                              onSet={fields => setTransfer(plan, stop.id, fields)}
                              onRemove={() => removeTransfer(plan, stop.id)}
                            />
                          )}
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => addStop(plan)}
                      className="flex items-center gap-1.5 text-sm text-amber-700 hover:bg-amber-50 px-3 py-1.5 rounded-lg w-full justify-center border border-dashed border-amber-300"
                    >
                      <PlusCircle className="w-4 h-4" /> Add stop
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
