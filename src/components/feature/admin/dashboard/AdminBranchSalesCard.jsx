import { useMemo, useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { SegmentedControl } from '@/components/shared/SegmentedControl'
import { useCurrency } from '@/hooks/shared/useCurrency'
import {
  colorForRow,
  companyTotals,
  groupLowestAndOther,
  groupTopAndOther,
  shareOfTotal,
} from '@/lib/admin/adminBranchRows'

const MODE_OPTIONS = [
  { value: 'top', label: 'Top 5' },
  { value: 'lowest', label: 'Lowest 5' },
]

// "Revenue share by branch": donut + table. Top 5 (or lowest 5) branches, the rest grouped as "Other".
export function AdminBranchSalesCard({ rows = [], colorMap = new Map(), saleCounts = new Map() }) {
  const [mode, setMode] = useState('top')
  const salesOf = (row) =>
    row.isOther
      ? row.memberIds.reduce((sum, id) => sum + (saleCounts.get(id) ?? 0), 0)
      : saleCounts.get(row.branchId) ?? null
  const { format } = useCurrency()
  const grouped = useMemo(
    () => (mode === 'lowest' ? groupLowestAndOther(rows) : groupTopAndOther(rows)),
    [rows, mode],
  )
  const totals = useMemo(() => companyTotals(rows), [rows])

  return (
    <SurfaceCard
      className="rounded-none border-0 bg-transparent shadow-none dark:bg-transparent dark:shadow-none"
      title="Branch sales"
      description="Revenue share and profit by branch for the selected range"
      actions={<SegmentedControl options={MODE_OPTIONS} value={mode} onChange={setMode} label="Show top or lowest branches" />}
    >
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <div className="relative h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={grouped}
                dataKey="revenue"
                nameKey="name"
                innerRadius={68}
                outerRadius={96}
                stroke="none"
                isAnimationActive={false}
              >
                {grouped.map((row) => (
                  <Cell key={row.branchId} fill={colorForRow(row, colorMap)} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xs text-slate-500">Total revenue</span>
            <span className="text-lg font-bold text-slate-900">{format(totals.revenue)}</span>
            <span className="text-xs text-slate-500">{rows.length} {rows.length === 1 ? 'branch' : 'branches'}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-2 font-semibold">Rank</th>
                <th className="py-2 pr-2 font-semibold">Branch</th>
                <th className="py-2 pr-2 text-right font-semibold">Sales</th>
                <th className="py-2 pr-2 text-right font-semibold">Revenue</th>
                <th className="py-2 pr-2 text-right font-semibold">Profit</th>
                <th className="py-2 pr-2 text-right font-semibold">Margin</th>
                <th className="py-2 text-right font-semibold">Share</th>
              </tr>
            </thead>
            <tbody>
              {grouped.map((row, index) => (
                <tr key={row.branchId} className="border-b border-slate-100">
                  <td className="py-2 pr-2 text-slate-500">{row.isOther ? '' : index + 1}</td>
                  <td className="py-2 pr-2">
                    <span className="flex items-center gap-2 font-medium text-slate-800">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: colorForRow(row, colorMap) }}
                      />
                      {row.name}
                    </span>
                  </td>
                  <td className="py-2 pr-2 text-right">{salesOf(row) ?? '—'}</td>
                  <td className="py-2 pr-2 text-right">{format(row.revenue)}</td>
                  <td className="py-2 pr-2 text-right">{format(row.profit)}</td>
                  <td className="py-2 pr-2 text-right">{row.margin === null ? '—' : `${row.margin}%`}</td>
                  <td className="py-2 text-right">{shareOfTotal(row.revenue, totals.revenue)}%</td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    No sales in this period.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </SurfaceCard>
  )
}

export default AdminBranchSalesCard
