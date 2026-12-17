import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { OTHER_BRANCH_COLOR, TOP_BRANCH_COUNT, colorForRow } from '@/lib/admin/adminBranchRows'
import { localIsoDate } from '@/lib/admin/dateRangePresets'
import { cn } from '@/lib/utils'

const OTHER_KEY = 'other'
const axisDate = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' })
const tooltipDate = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })

// Daily revenue per branch: the top 5 branches as lines, the rest summed as grey "Other".
// Solid up to the day before today; the segment ending at today is dashed (dev notes, all-branches section 3).
export function AdminCompanyDailyChart({ daily, colorMap, totals }) {
  const { format } = useCurrency()
  const branches = daily?.branches || []
  const top = branches.slice(0, TOP_BRANCH_COUNT)
  const hasOther = branches.length > TOP_BRANCH_COUNT
  const [hidden, setHidden] = useState(() => new Set())

  const rows = useMemo(() => {
    const today = localIsoDate()
    const topIds = new Set(top.map((b) => b.id))
    const days = daily?.days || []
    const lastIndex = days.length - 1
    return days.map((day, index) => {
      const row = { date: day.date }
      let other = 0
      for (const [branchId, value] of Object.entries(day.byBranch)) {
        if (!topIds.has(branchId)) other += value
      }
      const isDashed = day.date === today && index > 0
      for (const branch of top) {
        const value = day.byBranch[branch.id] ?? 0
        // Solid series ends on the last day before today; dashed series runs from the day before today to today.
        row[branch.id] = isDashed ? null : value
        row[`${branch.id}__dash`] = day.date === today || (index === lastIndex - 1 && days[lastIndex].date === today) ? value : null
      }
      row[OTHER_KEY] = isDashed ? null : other
      row[`${OTHER_KEY}__dash`] = day.date === today || (index === lastIndex - 1 && days[lastIndex].date === today) ? other : null
      return row
    })
    // top is derived from daily.branches, so daily identity covers it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daily])

  const toggle = (key) =>
    setHidden((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const legend = [
    ...top.map((b) => ({ key: b.id, label: b.name, color: colorForRow({ branchId: b.id }, colorMap) })),
    ...(hasOther
      ? [{ key: OTHER_KEY, label: `Other ${branches.length - TOP_BRANCH_COUNT} branches`, color: OTHER_BRANCH_COLOR }]
      : []),
  ]

  return (
    <SurfaceCard
      title="Daily revenue by branch"
      description="Top 5 branches as lines; the rest grouped as Other"
      actions={
        <div className="flex flex-wrap gap-2 text-xs">
          {legend.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => toggle(item.key)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1',
                hidden.has(item.key) ? 'border-slate-200 text-slate-400' : 'border-slate-300 text-slate-700',
              )}
            >
              <span className="size-2 rounded-full" style={{ background: item.color }} />
              {item.label}
            </button>
          ))}
        </div>
      }
    >
      {!branches.length ? (
        <p className="py-10 text-center text-sm text-slate-500">No sales in this period.</p>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 12, right: 12, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="date"
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                interval="preserveStartEnd"
                tickFormatter={(date) => axisDate.format(new Date(date))}
              />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => format(v)} width={80} />
              <Tooltip formatter={(value) => format(value)} labelFormatter={(date) => tooltipDate.format(new Date(date))} />
              {legend.map((item) =>
                hidden.has(item.key) ? null : (
                  <Line
                    key={item.key}
                    type="linear"
                    dataKey={item.key}
                    name={item.label}
                    stroke={item.color}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    connectNulls={false}
                    legendType="none"
                  />
                ),
              )}
              {legend.map((item) =>
                hidden.has(item.key) ? null : (
                  <Line
                    key={`${item.key}__dash`}
                    type="linear"
                    dataKey={`${item.key}__dash`}
                    name={item.label}
                    stroke={item.color}
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={{ r: 3 }}
                    legendType="none"
                  />
                ),
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {totals ? (
        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-slate-500">Company revenue</dt>
            <dd className="font-semibold text-slate-900">{format(totals.revenue)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Profit</dt>
            <dd className="font-semibold text-slate-900">{format(totals.profit)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Margin</dt>
            <dd className="font-semibold text-slate-900">{totals.margin === null ? '—' : `${totals.margin}%`}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Sales</dt>
            <dd className="font-semibold text-slate-900">{totals.sales}</dd>
          </div>
        </dl>
      ) : null}
    </SurfaceCard>
  )
}

export default AdminCompanyDailyChart
