export function formatCurrency(amount, currency) {
  if (Number.isNaN(amount)) return '–'
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD' }).format(amount)
  } catch {
    return `${amount} ${currency || ''}`
  }
}

// An item's cost is a range when cost_max is set and greater than cost; otherwise it's a single value.
// When per_day/per_person are set, "cost" is a rate (e.g. "$40/day") rather than a flat total,
// so the group total multiplies by the stop's day count and/or traveler count.
export function itemCostBounds(item, { days, travelers } = {}) {
  const min = Number(item.cost) || 0
  const hasMax = item.cost_max !== null && item.cost_max !== undefined && item.cost_max !== ''
  const max = hasMax ? Math.max(min, Number(item.cost_max) || 0) : min
  const multiplier = (item.per_day && days ? days : 1) * (item.per_person && travelers ? travelers : 1)
  return { min: min * multiplier, max: max * multiplier }
}

export function formatCostRange(min, max, currency) {
  if (min === max) return formatCurrency(min, currency)
  return `${formatCurrency(min, currency)} – ${formatCurrency(max, currency)}`
}

export function sumBudgetItems(items, { days, travelers } = {}) {
  return items.reduce((acc, item) => {
    const { min, max } = itemCostBounds(item, { days, travelers })
    return { min: acc.min + min, max: acc.max + max }
  }, { min: 0, max: 0 })
}
