import { useState } from 'react'
import { ArrowDown, Plane, Trash2 } from 'lucide-react'
import { itemCostBounds, formatCostRange } from '../../lib/formatCurrency'

const MODES = ['Flight', 'Train', 'Bus', 'Car', 'Ferry', 'Other']

export default function TransferRow({ transfer, toName, travelers, onSet, onRemove }) {
  const [adding, setAdding] = useState(false)

  if (!transfer && !adding) {
    return (
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-amber-600 mx-auto"
      >
        <ArrowDown className="w-3.5 h-3.5" />
        Add transfer{toName ? ` to ${toName}` : ''}
      </button>
    )
  }

  const t = transfer ?? { mode: 'Flight', description: '', cost: 0, cost_max: null, currency: 'USD', per_person: false }
  const { min, max } = itemCostBounds(t, { travelers })

  return (
    <div className="flex flex-wrap items-center gap-1.5 bg-white border border-dashed border-gray-300 rounded-lg px-2.5 py-1.5 text-xs">
      <Plane className="w-3.5 h-3.5 text-gray-400 shrink-0" />
      <select
        value={t.mode ?? 'Other'}
        onChange={e => onSet({ ...t, mode: e.target.value })}
        className="border border-transparent hover:border-gray-200 rounded px-1 py-0.5 bg-transparent focus:outline-none focus:border-amber-400"
      >
        {MODES.map(m => <option key={m} value={m}>{m}</option>)}
      </select>
      <input
        type="text"
        value={t.description ?? ''}
        onChange={e => onSet({ ...t, description: e.target.value })}
        placeholder={toName ? `to ${toName}…` : 'details…'}
        className="flex-1 min-w-[80px] border border-transparent hover:border-gray-200 rounded px-1.5 py-0.5 focus:outline-none focus:border-amber-400 bg-transparent"
      />
      <input
        type="number"
        min="0"
        step="0.01"
        value={t.cost}
        onChange={e => onSet({ ...t, cost: e.target.value })}
        title="Cost (or low end of range)"
        className="w-14 border border-transparent hover:border-gray-200 rounded px-1.5 py-0.5 text-right focus:outline-none focus:border-amber-400 bg-transparent"
      />
      <span className="text-gray-300">–</span>
      <input
        type="number"
        min="0"
        step="0.01"
        value={t.cost_max ?? ''}
        onChange={e => onSet({ ...t, cost_max: e.target.value === '' ? null : e.target.value })}
        placeholder="optional"
        title="High end of range (optional)"
        className="w-14 border border-transparent hover:border-gray-200 rounded px-1.5 py-0.5 text-right focus:outline-none focus:border-amber-400 bg-transparent placeholder:text-[10px]"
      />
      <label className="flex items-center gap-1 text-gray-500" title="Cost entered is a per-person rate, not a total">
        <input
          type="checkbox"
          checked={!!t.per_person}
          onChange={e => onSet({ ...t, per_person: e.target.checked })}
          className="accent-amber-500"
        />
        /pers
      </label>
      <span className="text-gray-400 ml-1">{formatCostRange(min, max, t.currency)}</span>
      <button
        type="button"
        onClick={() => { onRemove(); setAdding(false) }}
        className="p-0.5 text-gray-400 hover:text-red-500"
        title="Remove transfer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
