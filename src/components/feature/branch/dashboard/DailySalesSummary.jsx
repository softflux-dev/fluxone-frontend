import { Clock3, Package, ShoppingBag } from 'lucide-react'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { BRAND } from '@/lib/constants'
import { formatClockTime } from '@/lib/formatDateTime'

// Peak window API is 24h ("10:00–11:00") → show 12h AM/PM
function formatPeakWindow(peakHour) {
  if (!peakHour || peakHour === '—') return '—'
  const parts = String(peakHour).split(/[–-]/).map((p) => p.trim()).filter(Boolean)
  if (parts.length < 2) return formatClockTime(peakHour) || peakHour
  const start = formatClockTime(parts[0]) || parts[0]
  const end = formatClockTime(parts[1]) || parts[1]
  return `${start}–${end}`
}

export function DailySalesSummary({ summary = {}, className }) {
  const { format } = useCurrency()

  const items = [
    {
      label: 'Net revenue',
      value: format(summary.revenue),
      icon: ShoppingBag,
    },
    {
      label: 'Items sold',
      value: Number(summary.itemsSold || 0).toLocaleString(),
      icon: Package,
    },
    {
      label: 'Peak window',
      value: formatPeakWindow(summary.peakHour),
      sub: summary.peakHour && summary.peakHour !== '—' && summary.peakHourSales != null
        ? format(summary.peakHourSales) : null,
      icon: Clock3,
    },
  ]

  return (
    <SurfaceCard
      className={className}
      title="Daily Sales Summary"
      description="POS activity for the selected period"
      actions={
        <span
          className="rounded-full px-2.5 py-1 text-xs font-semibold text-white"
          style={{ background: BRAND.purple }}
        >
          {Number(summary.orders || 0).toLocaleString()} {Number(summary.orders) === 1 ? 'order' : 'orders'}
        </span>
      }
    >
      <div className="grid gap-3 lg:min-h-[260px]">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.label}
              className="flex items-center gap-3 rounded-xl bg-slate-50/80 px-3 py-3"
            >
              <div
                className="flex size-9 shrink-0 items-center justify-center rounded-lg"
                style={{ background: BRAND.soft, color: BRAND.deep }}
              >
                <Icon className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="break-words text-base font-semibold text-slate-900">{item.value}</p>
                {item.sub ? <p className="text-xs text-slate-400">{item.sub} at peak</p> : null}
              </div>
            </div>
          )
        })}
      </div>
    </SurfaceCard>
  )
}
