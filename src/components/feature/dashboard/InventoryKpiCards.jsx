import { memo } from 'react'
import { AlertTriangle, ClipboardList, PackageX, ReceiptText, Tag } from 'lucide-react'
import { StatCard } from '@/components/shared/StatsCards'
import { cn } from '@/lib/utils'

// Stock-health tiles (proposal section 4). Counts come from products stock, not catalog size.
const KPI_META = [
  { key: 'outOfStock', label: 'Out of stock', icon: PackageX },
  { key: 'lowStock', label: 'Low stock', icon: AlertTriangle },
  { key: 'openBranchRequests', label: 'Open branch requests', icon: ClipboardList },
  { key: 'purchaseOrdersAwaitingApproval', label: 'POs awaiting approval', icon: ReceiptText },
  { key: 'priceReviewsPending', label: 'Price reviews pending', icon: Tag },
]

function formatCount(value) {
  return Number(value || 0).toLocaleString()
}

function InventoryKpiCardsComponent({ kpis = {}, loading = false, className }) {
  return (
    <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5', className)}>
      {KPI_META.map((meta, index) => {
        const Icon = meta.icon
        return (
          <StatCard
            key={meta.key}
            index={index}
            label={meta.label}
            value={loading ? '...' : formatCount(kpis[meta.key])}
            icon={Icon}
          />
        )
      })}
    </div>
  )
}

export const InventoryKpiCards = memo(InventoryKpiCardsComponent)
export default InventoryKpiCards
