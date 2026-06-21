export function formatCurrency(amount, currency) {
  if (Number.isNaN(amount)) return '–'
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD' }).format(amount)
  } catch {
    return `${amount} ${currency || ''}`
  }
}

// An item's cost is a range when cost_max is set and greater than cost; otherwise it's a single value.
export function itemCostBounds(item) {
  const min = Number(item.cost) || 0
  const hasMax = item.cost_max !== null && item.cost_max !== undefined && item.cost_max !== ''
  const max = hasMax ? Math.max(min, Number(item.cost_max) || 0) : min
  return { min, max }
}

export function formatCostRange(min, max, currency) {
  if (min === max) return formatCurrency(min, currency)
  return `${formatCurrency(min, currency)} – ${formatCurrency(max, currency)}`
}

export function sumBudgetItems(items) {
  return items.reduce((acc, item) => {
    const { min, max } = itemCostBounds(item)
    return { min: acc.min + min, max: acc.max + max }
  }, { min: 0, max: 0 })
}
