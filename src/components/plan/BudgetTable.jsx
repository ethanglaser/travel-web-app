import { Plus, Minus } from 'lucide-react'
import { itemCostBounds, formatCostRange, sumBudgetItems } from '../../lib/formatCurrency'

export default function BudgetTable({ items, days, travelers, onAdd, onUpdate, onRemove }) {
  const total = sumBudgetItems(items, { days, travelers })

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <div className="grid grid-cols-[1fr_1fr_auto_auto_auto_auto] gap-1.5 px-2 py-1.5 bg-gray-50 text-[11px] font-medium text-gray-500 uppercase tracking-wide">
        <span>Category</span>
        <span>Description</span>
        <span className="text-right">Cost (or range)</span>
        <span title="Cost entered is a per-day rate, not a total">/Day</span>
        <span title="Cost entered is a per-person rate, not a total">/Pers</span>
        <span></span>
      </div>

      <div className="divide-y divide-gray-100">
        {items.map(item => {
          const { min, max } = itemCostBounds(item, { days, travelers })
          const hasMultiplier = (item.per_day && days) || (item.per_person && travelers)
          const totalHint = hasMultiplier ? `= ${formatCostRange(min, max, item.currency)} total` : null

          return (
            <div key={item.id} className="grid grid-cols-[1fr_1fr_auto_auto_auto_auto] gap-1.5 px-2 py-1.5 items-start">
              <input
                type="text"
                value={item.category}
                onChange={e => onUpdate(item.id, { category: e.target.value })}
                placeholder="Category"
                className="px-1.5 py-1 border border-transparent hover:border-gray-200 focus:border-amber-400 rounded text-sm focus:outline-none bg-transparent"
              />
              <textarea
                value={item.description ?? ''}
                onChange={e => onUpdate(item.id, { description: e.target.value })}
                placeholder="Details…"
                rows={1}
                ref={el => {
                  if (!el) return
                  el.style.height = 'auto'
                  el.style.height = `${el.scrollHeight}px`
                }}
                className="px-1.5 py-1 border border-transparent hover:border-gray-200 focus:border-amber-400 rounded text-sm focus:outline-none bg-transparent resize-none overflow-hidden leading-snug"
              />
              <div className="flex flex-col items-end">
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.cost}
                    onChange={e => onUpdate(item.id, { cost: e.target.value })}
                    title={hasMultiplier ? 'Rate (or low end of range) — multiplied into the total below' : 'Cost (or low end of range)'}
                    className="w-16 px-1.5 py-1 border border-transparent hover:border-gray-200 focus:border-amber-400 rounded text-sm text-right focus:outline-none bg-transparent"
                  />
                  <span className="text-gray-300 text-xs">–</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.cost_max ?? ''}
                    onChange={e => onUpdate(item.id, { cost_max: e.target.value === '' ? null : e.target.value })}
                    placeholder="optional"
                    title="High end of range (optional)"
                    className="w-16 px-1.5 py-1 border border-transparent hover:border-gray-200 focus:border-amber-400 rounded text-sm text-right focus:outline-none bg-transparent placeholder:text-[10px]"
                  />
                </div>
                {totalHint && <span className="text-[10px] text-gray-400">{totalHint}</span>}
              </div>
              <input
                type="checkbox"
                checked={item.per_day}
                onChange={e => onUpdate(item.id, { per_day: e.target.checked })}
                className="accent-amber-500"
              />
              <input
                type="checkbox"
                checked={item.per_person}
                onChange={e => onUpdate(item.id, { per_person: e.target.checked })}
                className="accent-amber-500"
              />
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                className="p-1 text-gray-400 hover:text-red-500 justify-self-end"
                title="Remove category"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
            </div>
          )
        })}
      </div>

      <button
        type="button"
        onClick={onAdd}
        className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs text-amber-700 hover:bg-amber-50 border-t border-gray-100"
      >
        <Plus className="w-3.5 h-3.5" /> Add category
      </button>

      <div className="flex items-center justify-between px-2 py-1.5 bg-gray-50 border-t border-gray-200 text-sm font-semibold text-gray-900">
        <span>Stop total</span>
        <span>{formatCostRange(total.min, total.max, items[0]?.currency)}</span>
      </div>
    </div>
  )
}
