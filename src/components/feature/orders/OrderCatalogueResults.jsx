import { Check, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { displayItemCode } from '@/lib/formatDisplayId'
import { money } from '@/lib/products/mapProduct'
import { orderableDisplayName, prevPurchasePrice } from '@/lib/orders/orderGenerate'
import { cn } from '@/lib/utils'
import { TableRowsSkeleton } from '@/components/ui/skeleton'

// Child: matching catalogue rows for one company block
export function OrderCatalogueResults({
  items = [],
  addedProductIds = new Set(),
  loading = false,
  onAdd,
  className,
}) {
  if (loading) {
    return <TableRowsSkeleton rows={4} className={className} />
  }

  if (!items.length) {
    return (
      <p className={cn('rounded-lg border border-dashed border-slate-200 bg-white px-3 py-4 text-sm text-slate-500', className)}>
        No matching items. Adjust filters or clear them to browse the catalogue.
      </p>
    )
  }

  return (
    <div className={cn('space-y-2', className)}>
      <p className="ml-2 mt-3 text-xs font-medium text-slate-500">
        {items.length} matching item{items.length === 1 ? '' : 's'} from the catalogue
      </p>
      {/* Fixed max height + internal scroll — keeps filters / order lines on-screen */}
      <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white sm:max-h-80">
        {items.map((product) => {
          const added = addedProductIds.has(product.id)
          const price = prevPurchasePrice(product)
          return (
            <li
              key={product.id}
              className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
            <div className="flex min-w-0 flex-1 items-center gap-3">
                {product.imageUrl ? (
                  <img
                    src={product.imageUrl}
                    alt={orderableDisplayName(product)}
                    className="h-12 w-12 shrink-0 rounded-md border border-slate-200 object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] text-slate-600">
                    No img
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {orderableDisplayName(product)}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {displayItemCode(product)}{' · '}
                    {product.parentId ? 'Variant product' : 'Normal product'}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                <p className="text-xs text-slate-500 sm:text-right">
                  Prev. price{' '}
                  <span className="font-medium text-slate-800">
                    {price > 0 ? `Rs ${money(price)}` : '—'}
                  </span>
                </p>
                {added ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled
                    className="shrink-0 border-emerald-200 bg-emerald-50 text-emerald-700"
                  >
                    <Check className="size-3.5" />
                    Added
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0 cursor-pointer border-purple-300 text-purple-800 hover:bg-purple-50"
                    onClick={() => onAdd?.(product)}
                  >
                    <Plus className="size-3.5" />
                    Add
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default OrderCatalogueResults
