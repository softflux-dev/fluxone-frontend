import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { SegmentedControl } from '@/components/shared/SegmentedControl'
import { useCurrency } from '@/hooks/shared/useCurrency'

const BAR_COLOR = '#8E238F'
const MODE_OPTIONS = [
  { value: 'top', label: 'Top 5' },
  { value: 'lowest', label: 'Lowest 5' },
]

// Top 5 or lowest 5 products at this branch, by revenue. One colour: no split between branches.
export function AdminBranchTopProducts({ top = [], lowest = [] }) {
  const { format } = useCurrency()
  const [mode, setMode] = useState('top')
  const rows = mode === 'top' ? top : lowest

  return (
    <SurfaceCard
      title={mode === 'top' ? 'Top 5 products' : 'Lowest 5 products'}
      description="Revenue at this branch"
      actions={<SegmentedControl label="Product list" options={MODE_OPTIONS} value={mode} onChange={setMode} />}
    >
      {!rows.length ? (
        <p className="py-10 text-center text-sm text-slate-500">No product sales in this period.</p>
      ) : (
        <div className="h-72 w-full overflow-x-auto">
          <ResponsiveContainer minWidth={510} width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 22, right: 8, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="productName" stroke="#64748b" fontSize={11} tickLine={false} interval={0} height={46}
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
              <Tooltip formatter={(value, name, item) => [`${format(value)} · ${item.payload.units} units`, 'Revenue']} />
              <Bar dataKey="revenue" fill={BAR_COLOR} radius={[4, 4, 0, 0]}>
                <LabelList dataKey="revenue" position="top" formatter={(v) => format(v)} fontSize={11} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </SurfaceCard>
  )
}

export default AdminBranchTopProducts
