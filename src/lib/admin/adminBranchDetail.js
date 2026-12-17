// Helpers for the one-branch dashboard (dev notes, sections 3 and 4).

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
// Monday first, as the notes show the heatmap rows.
export const HEATMAP_WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0]
export const HEATMAP_HOURS = Array.from({ length: 12 }, (_, i) => i + 9) // 09:00 – 20:59
export const HEATMAP_COLORS = ['#FAEDF9', '#EBB6E9', '#BF63BF', '#8A1E8B', '#650666']

export const COUNTER_COLORS = ['#8E238F', '#412283', '#D68CD5', '#94A3B8', '#C4CAD4']
export const AVERAGE_LINE_COLOR = '#98A2B3'

export function formatHour(hour) {
  return `${String(hour).padStart(2, '0')}:00`
}

// Colour band 0–4 for a value, splitting the min–max range into 5 equal bands.
export function heatBand(value, min, max) {
  if (max <= min) return 0
  const band = Math.floor(((value - min) / (max - min)) * 5)
  return Math.min(4, Math.max(0, band))
}

// Busiest hour, best weekday, quietest hour, from the shown squares only.
export function heatmapFacts(cells) {
  const shown = cells.filter((cell) => HEATMAP_HOURS.includes(cell.hour))
  if (!shown.length) return null

  const busiest = shown.reduce((best, cell) => (cell.avgRevenue > best.avgRevenue ? cell : best))
  const quietest = shown.reduce((best, cell) => (cell.avgRevenue < best.avgRevenue ? cell : best))

  const dayTotals = new Map()
  for (const cell of shown) {
    dayTotals.set(cell.weekday, (dayTotals.get(cell.weekday) || 0) + cell.avgRevenue)
  }
  const [bestWeekday, bestDayRevenue] = [...dayTotals.entries()].reduce((best, entry) =>
    entry[1] > best[1] ? entry : best,
  )

  return {
    busiest: { label: `${WEEKDAY_LABELS[busiest.weekday]} ${formatHour(busiest.hour)}`, value: busiest.avgRevenue },
    bestDay: { label: WEEKDAY_LABELS[bestWeekday], value: bestDayRevenue },
    quietest: { label: `${WEEKDAY_LABELS[quietest.weekday]} ${formatHour(quietest.hour)}`, value: quietest.avgRevenue },
  }
}
