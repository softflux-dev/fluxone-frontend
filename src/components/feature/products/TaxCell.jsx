import { EMPTY_DASH } from '@/lib/products/mapProduct'
import { formatMoney } from '@/lib/products/pricingBreakdown'

// One Tax column for every role: tax amount, with the percentage under it.
export function TaxCell({ percent, amount, empty = false }) {
  if (empty) return <span className="text-xs text-slate-400">{EMPTY_DASH}</span>
  const pct = Number(percent) || 0
  return (
    <div className="leading-tight whitespace-nowrap">
      <p className="font-mono text-xs font-semibold text-slate-800">{formatMoney(amount)}</p>
      <p className="text-[10px] text-slate-500">{pct > 0 ? `${pct}%` : 'Exempt'}</p>
    </div>
  )
}

export default TaxCell
