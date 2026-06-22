export function stopDays(stop) {
  if (stop.start_date && stop.end_date) {
    const diff = (new Date(stop.end_date) - new Date(stop.start_date)) / (1000 * 60 * 60 * 24)
    return diff >= 0 ? diff + 1 : null
  }
  return stop.duration_days || null
}
