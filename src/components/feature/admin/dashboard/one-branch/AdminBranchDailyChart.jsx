import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { ToggleChip } from '@/components/shared/SegmentedControl'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { AVERAGE_LINE_COLOR } from '@/lib/admin/adminBranchDetail'
import { localIsoDate } from '@/lib/admin/dateRangePresets'
import { formatRevenueAxisDate, formatRevenueTooltipDate } from '@/lib/formatDateTime'

const BRANCH_LINE_COLOR = '#8E238F'

// Daily revenue: this branch against the average of all trading branches (dev notes, one-branch section 4).
// Solid up to the day before today; the segment ending at today is dashed.
export function AdminBranchDailyChart({ days = [], branchName }) {
  const { format } = useCurrency()
  const [visible, setVisible] = useState({ branch: true, average: true })

  const { rows, total, average } = useMemo(() => {
    const today = localIsoDate()
    const lastIndex = days.length - 1
    const data = days.map((day, index) => {
      const dashed = day.date === today && index > 0
      const inDashedSpan = index >= lastIndex - 1 && days[lastIndex]?.date === today
      return {
        ...day,
        solid: dashed ? null : day.revenue,
        dashed: day.date === today || (inDashedSpan && index === lastIndex - 1) ? day.revenue : null,
        averageLine: day.average,
      }
    })
    const sum = days.reduce((acc, d) => acc + (Number(d.revenue) || 0), 0)
    const withSales = days.filter((d) => Number(d.revenue) > 0).length
    return { rows: data, total: sum, average: withSales ? Math.round(sum / withSales) : 0 }
  }, [days])

  const toggle = (key) => setVisible((current) => ({ ...current, [key]: !current[key] }))

  return (
    <SurfaceCard className="min-w-0 rounded-none border-0 bg-transparent shadow-none dark:bg-transparent dark:shadow-none"
      title="Daily revenue vs average trading branch"
      description={`${branchName} against the average of all trading branches`}
      actions={
        <div className="flex flex-wrap gap-2">
          <ToggleChip active={visible.branch} onToggle={() => toggle('branch')} color={BRANCH_LINE_COLOR}>
            {branchName}
          </ToggleChip>
          <ToggleChip active={visible.average} onToggle={() => toggle('average')} color={AVERAGE_LINE_COLOR}>
            Average branch
          </ToggleChip>
        </div>
      }
    >
      {!days.length ? (
        <p className="py-10 text-center text-sm text-slate-500">No sales in this period.</p>
      ) : (
        <>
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
                  tickFormatter={formatRevenueAxisDate}
                />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => format(v)} width={80} />
                <Tooltip formatter={(value) => format(value)} labelFormatter={formatRevenueTooltipDate} />
                {visible.branch ? (
                  <>
                    <Line type="linear" dataKey="solid" name={branchName} stroke={BRANCH_LINE_COLOR} strokeWidth={2} dot={{ r: 3 }} connectNulls={false} />
                    <Line type="linear" dataKey="dashed" name={branchName} stroke={BRANCH_LINE_COLOR} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3 }} legendType="none" />
                  </>
                ) : null}
                {visible.average ? (
                  <Line type="linear" dataKey="averageLine" name="Average branch" stroke={AVERAGE_LINE_COLOR} strokeWidth={2} dot={false} />
                ) : null}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <span className="font-semibold text-slate-800">{branchName} total</span>
            <span>
              Revenue {format(total)} · average per selling day {format(average)}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Hover a day for its figures. Click a name above to show or hide a line. Dashed: today so far.
          </p>
        </>
      )}
    </SurfaceCard>
  )
}

export default AdminBranchDailyChart
