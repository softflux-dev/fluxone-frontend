import { cn } from '@/lib/utils'

const STATUS_META = {
  in: { label: 'In stock', className: 'bg-emerald-50 text-emerald-700' },
  near: { label: 'Near threshold', className: 'bg-purple-50 text-purple-700' },
  low: { label: 'Low stock', className: 'bg-amber-50 text-amber-700' },
  out: { label: 'Out of stock', className: 'bg-red-50 text-red-700' },
}

export function StockStatusBadge({ status, label }) {
  const meta = STATUS_META[status] || STATUS_META.in
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold',
        meta.className,
      )}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current" />
      {label ?? meta.label}
    </span>
  )
}
