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
export function AdminBranchHeatmap({ cells: inputCells, branchName, periodLabel }) {
  const cells = Array.isArray(inputCells) ? inputCells : []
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
    <SurfaceCard
      padding="none"
      className="min-w-0 rounded-none border-0 bg-transparent shadow-none dark:bg-transparent dark:shadow-none"
      title={`When ${branchName} sells`}
      description={`Average revenue by weekday and hour · ${periodLabel}`}
    >
      {!facts ? (
        <p className="py-10 text-center text-sm text-slate-500">{cells.length ? 'No sales during the displayed hours (9 AM to 9 PM).' : 'No sales in this period.'}</p>
      ) : (
        <>
          <dl className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              ['Busiest hour', facts.busiest.label],
              ['Best day', `${facts.bestDay.label} · ${format(facts.bestDay.value)}`],
              ['Quietest hour', facts.quietest.label],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-primary/5 px-3 py-2 last:col-span-2 sm:last:col-span-1">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-0.5 text-sm font-semibold">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] table-fixed border-separate border-spacing-1 text-xs">
              <thead>
                <tr>
                  <th className="w-10" />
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
                          className="h-7 rounded-sm hover:ring-2 hover:ring-primary"
                          style={{ backgroundColor: HEATMAP_COLORS[band] }}
                        />
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-2 flex items-center justify-end gap-2 text-[11px] text-muted-foreground">
            <span className="mr-auto hidden sm:inline">Hover over a cell for average revenue and sales.</span>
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
