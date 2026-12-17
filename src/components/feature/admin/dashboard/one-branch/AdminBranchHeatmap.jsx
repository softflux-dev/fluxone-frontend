import { useMemo } from 'react'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { useCurrency } from '@/hooks/shared/useCurrency'
import {
  HEATMAP_COLORS,
  HEATMAP_HOURS,
  HEATMAP_WEEKDAY_ORDER,
  WEEKDAY_LABELS,
  formatHour,
  heatBand,
  heatmapFacts,
} from '@/lib/admin/adminBranchDetail'

// "When this branch sells": average revenue per weekday and hour.
export function AdminBranchHeatmap({ cells = [] }) {
  const { format } = useCurrency()

  const { byKey, min, max, facts } = useMemo(() => {
    const map = new Map(cells.map((cell) => [`${cell.weekday}-${cell.hour}`, cell]))
    const shown = cells.filter((cell) => HEATMAP_HOURS.includes(cell.hour))
    const values = shown.map((cell) => cell.avgRevenue)
    return {
      byKey: map,
      min: values.length ? Math.min(...values) : 0,
      max: values.length ? Math.max(...values) : 0,
      facts: heatmapFacts(cells),
    }
  }, [cells])

  return (
    <SurfaceCard title="When it sells" description="Average revenue by weekday and hour">
      {!cells.length ? (
        <p className="py-10 text-center text-sm text-slate-500">No sales in this period.</p>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-md bg-slate-100 px-2 py-1">Busiest: {facts.busiest.label}</span>
            <span className="rounded-md bg-slate-100 px-2 py-1">Best day: {facts.bestDay.label}</span>
            <span className="rounded-md bg-slate-100 px-2 py-1">Quietest: {facts.quietest.label}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="border-separate border-spacing-1 text-xs">
              <thead>
                <tr>
                  <th />
                  {HEATMAP_HOURS.map((hour) => (
                    <th key={hour} className="px-1 font-medium text-slate-500">
                      {String(hour).padStart(2, '0')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {HEATMAP_WEEKDAY_ORDER.map((weekday) => (
                  <tr key={weekday}>
                    <th className="pr-2 text-right font-medium text-slate-500">{WEEKDAY_LABELS[weekday]}</th>
                    {HEATMAP_HOURS.map((hour) => {
                      const cell = byKey.get(`${weekday}-${hour}`)
                      const value = cell?.avgRevenue ?? 0
                      const band = heatBand(value, min, max)
                      return (
                        <td
                          key={hour}
                          title={`${WEEKDAY_LABELS[weekday]} ${formatHour(hour)}–${formatHour(hour + 1)} · Avg ${format(value)} · about ${cell?.avgSales ?? 0} sales`}
                          className="size-7 rounded-sm"
                          style={{ backgroundColor: HEATMAP_COLORS[band] }}
                        />
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
            Less
            {HEATMAP_COLORS.map((color) => (
              <span key={color} className="size-3 rounded-sm" style={{ backgroundColor: color }} />
            ))}
            More
          </div>
        </>
      )}
    </SurfaceCard>
  )
}

export default AdminBranchHeatmap
