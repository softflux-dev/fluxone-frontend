import { EMPTY_DASH } from '@/lib/products/mapProduct'
import { formatMoney } from '@/lib/products/pricingBreakdown'

// One Tax / Profit column for every role: amount, with the percentage under it.
function AmountPctCell({ percent, amount, empty = false, zeroLabel, format = formatMoney }) {
  if (empty) return <span className="text-xs text-slate-400">{EMPTY_DASH}</span>
  const pct = Number(percent) || 0
  return (
    <div className="leading-tight whitespace-nowrap">
      <p className="font-mono text-xs font-semibold text-slate-800">{format(amount)}</p>
      <p className="text-[10px] text-slate-500">{pct === 0 && zeroLabel ? zeroLabel : `${pct}%`}</p>
    </div>
  )
}

export const TaxCell = (props) => <AmountPctCell zeroLabel="Exempt" {...props} />
export function ProfitCell(props) {
  if (props.empty || !(props.amount < 0)) return <AmountPctCell {...props} />
  return (
    <div>
      <AmountPctCell {...props} />
      <span className="text-xs font-semibold text-red-700">Below cost</span>
    </div>
  )
}
