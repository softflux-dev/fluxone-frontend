import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { COUNTER_COLORS } from '@/lib/admin/adminBranchDetail'

// "Items sold by cashier": one slice per cashier, plus a table with the same figures. Ranked by items sold.
export function AdminBranchCashierCard({ cashiers = [] }) {
  const { format } = useCurrency()
  const totalItems = cashiers.reduce((sum, c) => sum + c.itemCount, 0)
  const colorFor = (index) => COUNTER_COLORS[index % COUNTER_COLORS.length]

  return (
    <SurfaceCard className="min-w-0 rounded-none border-0 bg-transparent shadow-none dark:bg-transparent dark:shadow-none" title="Branch sales by cashier" description="Share of items sold in the selected period">
      {!cashiers.length ? (
        <p className="py-10 text-center text-sm text-slate-500">No cashier sales in this period.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
          <div className="relative h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={cashiers} dataKey="itemCount" nameKey="fullName" innerRadius={62} outerRadius={90} stroke="none" isAnimationActive={false}>
                  {cashiers.map((c, index) => (
                    <Cell key={c.staffId} fill={colorFor(index)} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xs text-slate-500">Items sold</span>
              <span className="text-base font-bold text-slate-900">{totalItems.toLocaleString('en-US')}</span>
              <span className="text-xs text-slate-500">{cashiers.length} cashiers</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-2 font-semibold">Cashier</th>
                  <th className="py-2 pr-2 text-right font-semibold">Items</th>
                  <th className="py-2 pr-2 text-right font-semibold">Sales</th>
                  <th className="py-2 pr-2 text-right font-semibold">Revenue</th>
                  <th className="py-2 text-right font-semibold">Share</th>
                </tr>
              </thead>
              <tbody>
                {cashiers.map((c, index) => (
                  <tr key={c.staffId} className="border-b border-slate-100">
                    <td className="py-2 pr-2">
                      <span className="flex items-center gap-2">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colorFor(index) }} />
                        <UserAvatar name={c.fullName} imageUrl={c.imageUrl} className="size-7" />
                        <span>
                          <span className="block font-medium text-slate-800">{c.fullName}</span>
                          {c.employeeId ? <span className="block text-xs text-primary">{c.employeeId}</span> : null}
                        </span>
                      </span>
                    </td>
                    <td className="py-2 pr-2 text-right font-semibold text-slate-900">{c.itemCount.toLocaleString('en-US')}</td>
                    <td className="py-2 pr-2 text-right">{c.saleCount}</td>
                    <td className="py-2 pr-2 text-right">{format(c.revenue)}</td>
                    <td className="py-2 text-right">{c.sharePct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </SurfaceCard>
  )
}

export default AdminBranchCashierCard
