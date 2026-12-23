import { useMemo, useState } from 'react'
import { Bar, BarChart, LabelList, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { SegmentedControl } from '@/components/shared/SegmentedControl'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { OTHER_BRANCH_COLOR, colorForRow, shareOfTotal } from '@/lib/admin/adminBranchRows'

const MODE_OPTIONS = [
  { value: 'top', label: 'Top 5' },
  { value: 'lowest', label: 'Lowest 5' },
]

// Top 5 or lowest 5 products across the company, each bar stacked by branch (dev notes, all-branches section 5).
export function AdminCompanyTopProducts({ top = [], lowest = [], colorMap, totals = null, topTotals = null }) {
  const { format } = useCurrency()
  const [mode, setMode] = useState('top')
  const products = mode === 'top' ? top : lowest

  // One stack segment per branch that sold any of these products; keys are `b_<branchId>`.
  const { rows, segments } = useMemo(() => {
    const seen = new Map()
    const data = products.map((product) => {
      const row = { productName: product.productName, units: product.units, revenue: product.revenue }
      for (const branch of product.branches) {
        row[`b_${branch.branchId}`] = branch.revenue
        if (!seen.has(branch.branchId)) seen.set(branch.branchId, branch.branchName)
      }
      return row
    })
    return {
      rows: data,
      segments: [...seen.entries()].map(([id, name]) => ({ id, name, color: colorForRow({ branchId: id }, colorMap) })),
    }
  }, [products, colorMap])

  return (
    <SurfaceCard
      title={mode === 'top' ? 'Top 5 products' : 'Lowest 5 products'}
      description="Revenue across all branches, stacked by branch"
      actions={<SegmentedControl label="Product list" options={MODE_OPTIONS} value={mode} onChange={setMode} />}
    >
      {!rows.length ? (
        <p className="py-10 text-center text-sm text-slate-500">No product sales in this period.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <div className="h-72 min-w-[520px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows} margin={{ top: 28, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="productName" stroke="#64748b" fontSize={11} tickLine={false} interval={0} height={48}
                    tick={({ x, y, index, payload }) => {
                      const name = String(payload.value)
                      const units = rows[index]?.units
                      return (
                        <text x={x} y={y} textAnchor="middle" fontSize={11} fill="currentColor">
                          <title>{name}</title>
                          <tspan x={x} dy={13}>{name.length > 14 ? name.slice(0, 13) + '…' : name}</tspan>
                          <tspan x={x} dy={16} fill="#64748b">{units} {units === 1 ? 'unit' : 'units'}</tspan>
                        </text>
                      )
                    }}
                  />
                  <YAxis hide />
                  <Tooltip
                    formatter={(value, name) => [format(value), name]}
                    labelFormatter={(label, payload) => `${label} · ${payload?.[0]?.payload?.units ?? 0} units`}
                  />
                  {segments.map((segment, index) => (
                    <Bar key={segment.id} dataKey={`b_${segment.id}`} name={segment.name} stackId="products" fill={segment.color || OTHER_BRANCH_COLOR}>
                      {index === segments.length - 1 && (
                        <LabelList dataKey="revenue" position="top" formatter={value => format(value)}
                          fontSize={11} fontWeight={600} fill="currentColor" />
                      )}
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
            {segments.map((segment) => (
              <span key={segment.id} className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: segment.color }} />
                {segment.name}
              </span>
            ))}
          </div>
          {totals ? (
            <div className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <div className="flex justify-between font-semibold text-slate-800">
                <span>All branches, all products</span>
                <span>{totals.units.toLocaleString('en-US')} units · {format(totals.revenue)}</span>
              </div>
              {mode === 'top' && topTotals ? (
                <div className="mt-1 text-slate-600">
                  Selected products · {topTotals.units.toLocaleString('en-US')} units · {format(topTotals.revenue)} · {shareOfTotal(topTotals.revenue, totals.revenue)}% of revenue
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </SurfaceCard>
  )
}

export default AdminCompanyTopProducts
