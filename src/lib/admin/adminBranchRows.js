// Per-branch figures for the Admin all-branches view.
// Built from the existing dashboard API response: no extra request.

// Clear of the status colours (green, amber, red) and the grey used for 'Other'.
// Plum ramp from the app brand (#8E238F), one hue, plus the brand's deep violet for contrast between two branches.
export const BRANCH_PALETTE = ['#8E238F', '#412283', '#BF63BF', '#D68CD5', '#650666']
export const OTHER_BRANCH_COLOR = '#C4CAD4'
export const TOP_BRANCH_COUNT = 5

const round1 = (n) => Math.round(n * 10) / 10

// One row per branch, sorted by revenue (highest first).
export function buildBranchRows(branchProfitOverview, branchInventoryStatus) {
  const totals = new Map()
  for (const month of branchProfitOverview?.monthlyData || []) {
    for (const b of month.branches || []) {
      const row = totals.get(b.branchId) || { branchId: b.branchId, name: b.branchName, revenue: 0, profit: 0 }
      row.revenue += Number(b.revenue) || 0
      row.profit += Number(b.profit) || 0
      totals.set(b.branchId, row)
    }
  }

  const stockByBranch = new Map((branchInventoryStatus?.branchBreakdown || []).map((s) => [s.branchId, s]))

  return [...totals.values()]
    .map((row) => {
      const stock = stockByBranch.get(row.branchId)
      return {
        ...row,
        margin: row.revenue > 0 ? round1((row.profit / row.revenue) * 100) : null,
        healthScore: stock?.healthScore ?? null,
        criticalAlerts: (stock?.criticalStock ?? 0) + (stock?.outOfStock ?? 0),
      }
    })
    .sort((a, b) => b.revenue - a.revenue)
}

// Picked branches, then one grey "Other N branches" row so the total still adds up.
// memberIds lists the branches folded into Other (used for their sale counts).
function withOther(picked, rest) {
  if (!rest.length) return picked

  const other = rest.reduce(
    (sum, r) => ({ ...sum, revenue: sum.revenue + r.revenue, profit: sum.profit + r.profit }),
    { branchId: 'other', name: `Other ${rest.length} branches`, revenue: 0, profit: 0, isOther: true, memberIds: rest.map((r) => r.branchId) },
  )
  other.margin = other.revenue > 0 ? round1((other.profit / other.revenue) * 100) : null
  return [...picked, other]
}

// Top N branches by revenue (the rest grouped as Other).
export function groupTopAndOther(rows, count = TOP_BRANCH_COUNT) {
  const descending = [...rows].sort((a, b) => b.revenue - a.revenue)
  return withOther(descending.slice(0, count), descending.slice(count))
}

// Lowest N branches by revenue (the rest grouped as Other). Shown lowest first.
export function groupLowestAndOther(rows, count = TOP_BRANCH_COUNT) {
  const ascending = [...rows].sort((a, b) => a.revenue - b.revenue)
  return withOther(ascending.slice(0, count), ascending.slice(count))
}

export function shareOfTotal(value, total) {
  return total > 0 ? round1((value / total) * 100) : 0
}

// Colour per branch, fixed by the branch list order (name) so a branch keeps its colour when ranks change.
export function buildBranchColorMap(branches = []) {
  return new Map(branches.map((b, i) => [b.id, BRANCH_PALETTE[i % BRANCH_PALETTE.length]]))
}

export function colorForRow(row, colorMap) {
  return row.isOther ? OTHER_BRANCH_COLOR : colorMap.get(row.branchId) ?? OTHER_BRANCH_COLOR
}

export function companyTotals(rows) {
  const revenue = rows.reduce((s, r) => s + r.revenue, 0)
  const profit = rows.reduce((s, r) => s + r.profit, 0)
  return {
    revenue,
    profit,
    margin: revenue > 0 ? round1((profit / revenue) * 100) : null,
  }
}
