import { memo } from 'react'
import { AlertTriangle, ClipboardList, PackageX, ReceiptText } from 'lucide-react'
import { StatCard } from '@/components/shared/StatsCards'
import { cn } from '@/lib/utils'

// Branch Manager approval and stock tiles (proposal section 3).
const KPI_META = [
  { key: 'outOfStock', label: 'Out of stock', icon: PackageX },
  { key: 'lowStock', label: 'Low stock', icon: AlertTriangle },
  { key: 'openStockRequests', label: 'Open stock requests', icon: ClipboardList },
  { key: 'purchaseOrdersAwaitingApproval', label: 'POs awaiting your approval', icon: ReceiptText },
]

function formatCount(value) {
  return Number(value || 0).toLocaleString()
}

function formatAge(seconds) {
  const s = Number(seconds)
  if (!Number.isFinite(s) || s <= 0) return null
  const hours = Math.floor(s / 3600)
  if (hours >= 24) return `Oldest ${Math.floor(hours / 24)}d`
  if (hours >= 1) return `Oldest ${hours}h`
  return `Oldest ${Math.max(1, Math.floor(s / 60))}m`
}

function BranchStockHealthCardsComponent({ health = {}, loading = false, className }) {
  return (
    <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4', className)}>
      {KPI_META.map((meta, index) => {
        const Icon = meta.icon
        const note = meta.key === 'openStockRequests' ? formatAge(health.oldestOpenRequestAgeSeconds) : null
        return (
          <StatCard
            key={meta.key}
            index={index}
            label={meta.label}
            value={loading ? '...' : formatCount(health[meta.key])}
            note={note}
            icon={Icon}
          />
        )
      })}
    </div>
  )
}

export const BranchStockHealthCards = memo(BranchStockHealthCardsComponent)
export default BranchStockHealthCards
