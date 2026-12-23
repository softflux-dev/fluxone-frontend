import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PATHS } from '@/router/paths'
import { SurfaceCard } from '@/components/shared/SurfaceCard'

const categories = [
  { key: 'healthyStock', name: 'Healthy', fill: '#319B68' },
  { key: 'lowStock', name: 'Low', fill: '#EBA32B' },
  { key: 'criticalStock', name: 'Critical', fill: '#F06A52' },
  { key: 'outOfStock', name: 'Out of stock', fill: '#A32950' },
]

export function BranchStockSnapshot({ snapshot, loading }) {
  const total = snapshot?.totalSkus ?? 0
  const rows = categories.map(category => {
    const count = snapshot?.[category.key] ?? 0
    return { ...category, count, share: total ? (count / total) * 100 : 0 }
  })

  const healthyRate = total ? ((snapshot.healthyStock / total) * 100).toFixed(1) : '0.0'

  return (
    <SurfaceCard
      title={snapshot ? `Branch Stock Snapshot (${total.toLocaleString()} SKUs)` : 'Branch Stock Snapshot'}
      actions={
        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
          Current stock
        </span>
      }
      className="flex h-full flex-col"
      bodyClassName="@container flex flex-1 flex-col justify-center"
    >
      {!snapshot ? (
        <p role="status" className="py-12 text-center text-sm text-slate-500">
          {loading ? 'Loading stock…' : 'Stock snapshot unavailable.'}
        </p>
      ) : !total ? (
        <p className="py-12 text-center text-sm text-slate-500">No active SKUs in this branch.</p>
      ) : (
        <div className="grid flex-1 items-center gap-5 py-2 @md:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)] @xl:gap-8">
          <div className="relative mx-auto w-full max-w-64 @xl:max-w-80" aria-hidden="true">
            <svg viewBox="0 0 100 100" width="256" height="256" className="block h-auto w-full">
              <g fill="none" strokeWidth="15" transform="rotate(-90 50 50)">
                {rows.map((row, index) => {
                  if (!row.count) return null
                  const start = rows.slice(0, index).reduce((sum, item) => sum + item.share, 0)
                  return (
                    <circle
                      key={row.key}
                      cx="50" cy="50" r="42"
                      pathLength="100"
                      stroke={row.fill}
                      strokeDasharray={`${row.share} ${100 - row.share}`}
                      strokeDashoffset={-start}
                    />
                  )
                })}
              </g>
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums @xl:text-3xl">{healthyRate}%</span>
              <span className="text-xs text-muted-foreground">Optimal rate</span>
            </div>
          </div>
          <dl className="space-y-4 text-sm tabular-nums @xl:space-y-6">
            <div className="sr-only"><dt>Optimal rate</dt><dd>{healthyRate}%</dd></div>
            {rows.map(row => (
              <div key={row.key} className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2">
                  <span className="size-3.5 rounded-[4px]" style={{ backgroundColor: row.fill }} />
                  {row.name}
                </dt>
                <dd className="flex items-center gap-3">
                  <strong>{row.count.toLocaleString()}</strong>
                  <span className="w-12 text-right text-xs text-muted-foreground">{row.share.toFixed(1)}%</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <Link
        to={PATHS.branch.inventory}
        className="mt-4 inline-flex w-fit items-center gap-2 rounded-md py-2 text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary"
      >
        Open Stock &amp; Requests <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </SurfaceCard>
  )
}
