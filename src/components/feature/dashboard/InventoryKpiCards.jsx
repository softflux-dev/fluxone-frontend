import { AlertTriangle, Boxes, PackageX, Layers, FolderTree, Wallet } from 'lucide-react'
import { StatCard } from '@/components/shared/StatsCards'
import { useCurrency } from '@/hooks/shared/useCurrency'

export function InventoryKpiCards({ kpis, loading }) {
  const { format } = useCurrency()
  const { totalItems, variantCount, healthyStock, lowStock, criticalStock } = kpis
  const rate = totalItems ? (100 * healthyStock / totalItems).toFixed(1) : '0.0'
  const cards = [
    ['Total items', Boxes, `${totalItems} SKUs`, `${totalItems - variantCount} products · ${variantCount} variants`],
    ['Categories', Layers, kpis.totalCategories, 'Active product categories'],
    ['Subcategories', FolderTree, kpis.totalSubCategories, 'Active subcategories'],
    ['Out of stock', PackageX, kpis.outOfStock, 'SKUs at or below zero'],
    ['Low / Critical', AlertTriangle, `${lowStock - criticalStock} / ${criticalStock}`, `${healthyStock} healthy · ${rate}% optimal`],
    ['Stock value', Wallet, format(kpis.stockValue), 'At purchase price'],
  ]
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
      {cards.map(([label, icon, value, note], index) => (
        <StatCard key={label} label={label} index={index} icon={icon}
          value={loading ? '…' : value} note={loading ? null : note}
          valueClassName="break-words text-xl font-bold" />
      ))}
    </div>
  )
}

export default InventoryKpiCards
