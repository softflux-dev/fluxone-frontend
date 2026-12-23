import { useState } from 'react'
import { TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { BRAND } from '@/lib/constants'
import { formatPct } from '@/lib/branch/mapBranchDashboard'

const LIST_MIN_H = 260

export function ProductSalesInsights({
  topProducts = [],
  lowProducts = [],
  className,
}) {
  const { format } = useCurrency()
  // Default: Top Products (highest sales)
  const [viewMode, setViewMode] = useState('top') // 'top' | 'low'

  const tops = Array.isArray(topProducts) ? topProducts : []
  const lows = Array.isArray(lowProducts) ? lowProducts : []
  const hasLowList = lows.length > 0

  // If low list empty, stay on top tab
  const activeMode = viewMode === 'low' && !hasLowList ? 'top' : viewMode

  const isTop = activeMode === 'top'
  const products = isTop ? tops : lows
  // Scale by units within the active list. Net returns extend left of zero.
  const units = products.map(item => Number(item.units) || 0)
  const min = Math.min(0, ...units)
  const max = Math.max(0, ...units)
  const scale = 100 / (max - min || 1)
  const origin = -min * scale

  return (
    <SurfaceCard
      className={className}
      title="Product Sales"
      description="Highest vs lowest units sold"
      actions={
        <div className="flex flex-wrap rounded-lg bg-slate-100 p-0.5 border border-slate-200">
          <button
            type="button"
            aria-pressed={isTop}
            onClick={() => setViewMode('top')}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1 ${
              activeMode === 'top'
                ? 'bg-white text-emerald-800 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="size-3 text-emerald-600" />
            Top Products
          </button>
          <button
            type="button"
            onClick={() => hasLowList && setViewMode('low')}
            aria-pressed={!isTop}
            disabled={!hasLowList}
            title={
              hasLowList
                ? 'Products with the lowest sales'
                : 'Needs more sold products to show a separate lowest list'
            }
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all flex items-center gap-1 ${
              !hasLowList
                ? 'cursor-not-allowed text-slate-400 opacity-60'
                : activeMode === 'low'
                  ? 'cursor-pointer bg-white text-rose-800 shadow-2xs font-bold'
                  : 'cursor-pointer text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingDown className="size-3 text-rose-600" />
            Low Products
          </button>
        </div>
      }
    >
      <div className="space-y-3" style={{ minHeight: LIST_MIN_H }}>
        {isTop ? (
          <p className="flex items-center gap-1.5 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
            <ArrowUpRight className="size-3.5 text-emerald-600" />
            Products with the highest units sold in this period
          </p>
        ) : (
          <p className="flex items-center gap-1.5 rounded-lg border border-rose-100 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800">
            <ArrowDownRight className="size-3.5 text-rose-600" />
            Products with the lowest units sold in this period
          </p>
        )}
        {products.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No product sales for this date.</p>
        ) : (
          <ol aria-label="Units sold by product" className="grid gap-2.5">
            {products.map((item, idx) => (
              <li key={item.id || item.name} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="flex items-center gap-3">
                  <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isTop ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}>
                    #{idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-xs font-bold text-slate-900 sm:text-sm">{item.name}</p>
                    <p className="text-[11px] text-slate-500">{item.units} units sold</p>
                  </div>
                  <div className="max-w-[45%] break-words text-right">
                    <p className="text-xs font-bold text-slate-900 sm:text-sm">{format(item.sales)}</p>
                    <span className={`text-[11px] font-bold ${isTop ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {formatPct(item.changePct)}
                    </span>
                  </div>
                </div>
                <div aria-hidden="true" className="relative mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="absolute h-full rounded-full"
                    style={{
                      background: `linear-gradient(90deg, ${BRAND.purple}, ${BRAND.deep})`,
                      left: `${origin + Math.min(0, units[idx]) * scale}%`,
                      width: `${Math.abs(units[idx]) * scale}%`,
                    }}
                  />
                  {min < 0 && max > 0 && (
                    <span className="absolute h-full w-px bg-slate-600" style={{ left: `${origin}%` }} />
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </SurfaceCard>
  )
}

export default ProductSalesInsights
