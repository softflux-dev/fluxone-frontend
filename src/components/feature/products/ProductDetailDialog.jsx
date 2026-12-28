import { useEffect, useState } from 'react'
import {
  Dialog, DialogContent, DialogTitle, DialogFooter, DialogCancelButton,
} from '@/components/ui/dialog'
import { useAppDispatch } from '@/rtk/hooks'
import { Skeleton, TableRowsSkeleton } from '@/components/ui/skeleton'
import { ProductHistory } from './ProductHistory'
import { fetchProductDetail } from '@/rtk/features/products/productsSlice'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { displayItemCode } from '@/lib/formatDisplayId'
import { EMPTY_DASH, formatInventoryStock, money, PRODUCT_TYPES } from '@/lib/products/mapProduct'
import { variantSkuLabel } from '@/lib/products/variantDisplay'
import { formatMoney, getPricingBreakdown } from '@/lib/products/pricingBreakdown'
import { resolvePromoLabel } from '@/components/feature/products/PromotionColumns'
import { ProductImageCell, ProductTypePill } from '@/components/feature/products/ProductStatusToggle'

function LoadProduct({ id, preview, children }) {
  const dispatch = useAppDispatch()
  const [result, setResult] = useState(null)
  useEffect(() => {
    const request = dispatch(fetchProductDetail(id))
    request.then(setResult)
    return () => request.abort()
  }, [dispatch, id])

  if (!result || result.meta.aborted) {
    return preview ? children(preview, true) : <TableRowsSkeleton rows={4} />
  }
  if (!fetchProductDetail.fulfilled.match(result)) {
    return <p role="alert">Could not load this product. Please try again.</p>
  }
  return children(result.payload.data)
}

function Fields({ items }) {
  return (
    <dl className="grid flex-1 gap-5 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-slate-500">{label}</dt>
          <dd className="mt-1 break-words font-semibold tabular-nums">{value || EMPTY_DASH}</dd>
        </div>
      ))}
    </dl>
  )
}

function CurrentData({ row, priceCurrency }) {
  const { currency } = useCurrency()
  const { taxAmount, discounted, purchase } = getPricingBreakdown(row)
  const taxLabel = row.taxPercent ? row.taxPercent + '%' : 'Exempt'
  return (
    <div className="space-y-5">
      <h2 className="font-semibold">Pricing ({priceCurrency || currency})</h2>
      <Fields items={[
        ['Purchase', money(row.purchasePrice)],
        ['Selling', money(row.sellingPrice)],
        ['Tax', `${formatMoney(taxAmount)} (${taxLabel})`],
        ['Discount %', `${row.discountPercent}%`],
        ['Final (incl. tax)', money(row.finalPrice)],
        ['Profit', `${formatMoney(discounted - purchase)} (${row.profitPercent}%)`],
        ['Discount & Offers', resolvePromoLabel(row)],
      ]} />
      <div className="grid gap-4 border-t pt-5 sm:grid-cols-2">
        {[
          ['Purchase Price', row.lastPurchasePrice, row.purchasePrice, {
            Last: row.lastPurchaseVendorName,
            Current: row.currentPurchaseVendorName,
          }],
          ['Selling Price', row.lastSellingPrice, row.sellingPrice],
        ].map(([title, last, current, vendors]) => (
          <section key={title} className="min-w-0 rounded-xl bg-slate-50 p-4">
            <h2 className="font-semibold">{title}</h2>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              {[
                ['Last', last],
                ['Current', current],
              ].map(([label, price]) => (
                <div key={label} className="min-w-0 break-words">
                  <dt className="text-xs text-slate-500">{label}</dt>
                  <dd className="mt-1 font-semibold tabular-nums">{money(price)}</dd>
                  {vendors && (
                    <dd className="mt-2 text-xs">
                      <span className="block text-slate-500">Supplier</span>
                      {vendors[label] || EMPTY_DASH}
                    </dd>
                  )}
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  )
}

function BundleItems({ items, pending }) {
  return (
    <section className="mt-5 space-y-3 border-t pt-4">
      <h2 className="font-semibold">Bundle Items</h2>
      {pending ? <TableRowsSkeleton rows={2} /> : items.length === 0 ? (
        <p className="text-sm text-slate-500">No items in this bundle.</p>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <table aria-label="Items per bundle" className="w-full table-fixed text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th scope="col" className="px-3 py-2">Item name</th>
                <th scope="col" className="px-3 py-2">Variant</th>
                <th scope="col" className="w-20 px-3 py-2 text-right">Quantity</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map(item => (
                <tr key={item.itemId}>
                  <th scope="row" className="break-words px-3 py-2.5 font-medium">
                    {item.itemName || EMPTY_DASH}
                  </th>
                  <td className="break-words px-3 py-2.5">{item.variantLabel || EMPTY_DASH}</td>
                  <td className="break-words px-3 py-2.5 text-right tabular-nums">
                    {item.quantity == null ? EMPTY_DASH : Number(item.quantity).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function ProductView({ product, pending = false }) {
  const [tab, setTab] = useState('Product Details')
  const [skuId, setSkuId] = useState(product.variants[0]?.id)
  const sku = product.variants.find(item => item.id === skuId) ?? product.variants[0]
  const row = sku || product
  const noSku = !sku && product.type === PRODUCT_TYPES.VARIANT
  const loadingVariants = pending && noSku
  const placeholder = <Skeleton className="h-5 w-24 max-w-full" />
  const stock = noSku ? EMPTY_DASH : formatInventoryStock(row.quantity, row.reorderPoint).display
  const variant = sku ? variantSkuLabel(sku) : product.variantLabel
  const skuFields = sku || loadingVariants ? [
    ['SKU ID', sku ? displayItemCode(sku) : placeholder],
    ['SKU barcode', sku ? sku.barcode : placeholder],
  ] : []
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4 pr-8">
        <div className="min-w-0">
          <DialogTitle className="mb-1">{product.name}</DialogTitle>
          <ProductTypePill type={product.type} />
        </div>
        {loadingVariants && tab !== 'History' && <Skeleton className="h-12 w-44" />}
        {sku && tab !== 'History' && (
          <label className="grid max-w-full gap-1 text-xs text-slate-600">
            Variant
            <select className="min-w-0 rounded-lg border p-2 text-sm" value={sku.id}
              onChange={event => setSkuId(event.target.value)}>
              {product.variants.map(item => (
                <option key={item.id} value={item.id}>{variantSkuLabel(item)} · {displayItemCode(item)}</option>
              ))}
            </select>
          </label>
        )}
      </header>
      <div className="mt-2 flex flex-wrap gap-x-4 border-b text-xs sm:text-sm">
        {['Product Details', 'Current Data', 'History'].map(label => (
          <button key={label} type="button" aria-pressed={tab === label} onClick={() => setTab(label)}
            className="cursor-pointer border-b-2 border-transparent py-3 font-medium text-slate-500 aria-pressed:border-primary aria-pressed:text-primary">
            {label}
          </button>
        ))}
      </div>
      <div className="pt-5">
        {tab === 'History' ? (
          <ProductHistory product={product} Pricing={CurrentData} />
        ) : tab === 'Product Details' ? (
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="[&>img]:size-28 [&>img]:object-contain">
              <ProductImageCell name={row.name} src={row.imageUrl || product.imageUrl} type={product.type} />
            </div>
            <Fields items={[
              ['Product ID', displayItemCode(product)],
              ['Name', product.name],
              ['Variant', loadingVariants ? placeholder : variant],
              ['Current stock', loadingVariants ? placeholder : stock],
              ['Barcode', product.barcode],
              ...skuFields,
            ]} />
          </div>
        ) : loadingVariants ? <TableRowsSkeleton rows={4} /> : noSku ? <p>No variants available.</p> : sku ? (
          <LoadProduct key={sku.id} id={sku.id}>{data => <CurrentData row={data} />}</LoadProduct>
        ) : <CurrentData row={product} />}
        {tab === 'Product Details' && product.type === PRODUCT_TYPES.BUNDLE && (
          <BundleItems items={product.bundleItems} pending={pending} />
        )}
      </div>
    </>
  )
}

export function ProductDetailDialog({ product, onClose }) {
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent>
        <LoadProduct key={product.id} id={product.id} preview={product}>
          {(data, pending) => <ProductView product={data} pending={pending} />}
        </LoadProduct>
        <DialogFooter>
          <DialogCancelButton>Close</DialogCancelButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
