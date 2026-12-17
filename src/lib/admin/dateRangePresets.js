// Date presets for the admin dashboard filter (dev notes, header). Dates are local calendar days.

export const DATE_PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'last7', label: 'Last 7 days' },
  { key: 'this_month', label: 'This month' },
  { key: 'last_month', label: 'Last month' },
  { key: 'custom', label: 'Custom' },
]

export const DEFAULT_PRESET = 'this_month'

export function localIsoDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// Returns { from, to } for a preset key, or null for 'custom'.
export function presetRange(key, now = new Date()) {
  const today = localIsoDate(now)
  switch (key) {
    case 'today':
      return { from: today, to: today }
    case 'yesterday': {
      const day = localIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
      return { from: day, to: day }
    }
    case 'last7':
      return { from: localIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)), to: today }
    case 'this_month':
      return { from: localIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: today }
    case 'last_month':
      return {
        from: localIsoDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        to: localIsoDate(new Date(now.getFullYear(), now.getMonth(), 0)),
      }
    default:
      return null
  }
}
