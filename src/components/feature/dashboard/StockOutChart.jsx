import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { BRAND } from '@/lib/constants'

export function StockOutChart({ rows = [], periodLabel }) {
  const total = rows[0]?.dayTotal || 0
  const max = rows[0]?.quantity || 1
  return (
    <SurfaceCard className="h-full min-w-0" title="Top 10 Items by Quantity Out"
      description={`${periodLabel} · Stock out, damaged and expired units`}>
      {rows.length ? (
        <>
          <ol className="space-y-4">
            {rows.map(row => (
              <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[minmax(0,2fr)_3fr_auto]">
                <span className="truncate font-medium" title={row.name}>{row.name}</span>
                <div className="col-span-2 row-start-2 h-3 overflow-hidden rounded bg-muted sm:col-span-1 sm:col-start-2 sm:row-start-1">
                  <div className="h-full rounded" style={{
                    width: `${100 * row.quantity / max}%`,
                    background: `linear-gradient(90deg, ${BRAND.purple}, ${BRAND.deep})`,
                  }} />
                </div>
                <span className="text-xs tabular-nums">
                  {row.quantity.toLocaleString()} units · {total ? (100 * row.quantity / total).toFixed(1) : '—'}%
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-5 border-t pt-3 text-xs text-muted-foreground">
            Share of the selected period’s total · {total.toLocaleString()} units
          </p>
        </>
      ) : <p className="py-6 text-center text-sm text-muted-foreground">No outbound stock in this period.</p>}
    </SurfaceCard>
  )
}

export default StockOutChart
