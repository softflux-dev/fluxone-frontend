import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  Dialog,
  DialogCancelButton,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/select'
import { ControlCatalogFilters } from '@/components/feature/control/ControlCatalogFilters'
import { ProductStockPickerList } from '@/components/feature/control/ProductStockPickerList'
import { BRAND } from '@/lib/constants'
import { ProductImageCell } from '@/components/feature/products/ProductStatusToggle'
import { money, PRODUCT_TYPES } from '@/lib/products/mapProduct'
import { useFieldErrors } from '@/hooks/shared/useFieldErrors'
import {
  fetchControlProductDetail,
  fetchControlProductOptions,
  fetchControlSuppliers,
} from '@/hooks/inventory/useInventoryControl'
import { cn } from '@/lib/utils'
import { QuantityInput } from '@/components/shared/WholeNumberInput'
// Review is the final step — Save runs here (no separate Confirm).
const STEPS = [
  { id: 1, label: '1. Add items' },
  { id: 2, label: '2. Review' },
]

const emptyFilters = () => ({
  q: '',
  categoryId: '',
  subcategoryId: '',
  productId: '',
  variantTypeId: '',
  variantValueId: '',
  type: '',
})

function lineFromProduct(product) {
  return {
    productId: product.id,
    productName: product.productName || product.name || 'Item',
    itemCode: product.itemCode || '',
    scale: product.scale || 'unit',
    imageUrl: product.imageUrl || null,
    // Used to warn that Stock In assembles recipe components
    type: product.type || '',
    quantity: '1',
    purchasePrice: '',
    sellingPrice: '',
    prevPurchase: product.purchasePrice,
    prevSelling: product.sellingPrice,
  }
}

// Recipe + component stock → how many complete bundles can be assembled right now.
function bundleInfoFromDetail(detail) {
  const items = (detail?.bundleItems || []).map((c) => {
    const need = Number(c.quantity) || 1
    const have = Number(c.itemStock) || 0
    return {
      itemId: c.itemId,
      name: [c.itemName, c.variantLabel].filter(Boolean).join(' - ') || 'Item',
      need,
      have,
      canMake: Math.floor(have / need),
    }
  })
  return { items, max: items.length ? Math.min(...items.map((i) => i.canMake)) : 0 }
}

// Per-line max, plus components shared by several selected bundles.
function bundleStockError(lines, info) {
  const used = new Map()
  for (const row of lines) {
    const b = info[row.productId]
    if (row.type !== PRODUCT_TYPES.BUNDLE || !b) continue
    const qty = Number(row.quantity) || 1
    if (qty > b.max) return `${row.productName}: only ${b.max} bundle(s) can be assembled from current component stock.`
    for (const c of b.items) used.set(c.itemId, { ...c, total: (used.get(c.itemId)?.total || 0) + c.need * qty })
  }
  for (const c of used.values()) {
    if (c.total > c.have) return `Not enough ${c.name}: selected bundles need ${c.total}, only ${c.have} in stock.`
  }
  return ''
}

// Multi-item stock-in — supplier + checkbox product table → review & save.
export function AddStockInDialog({
  open,
  onOpenChange,
  catalog,
  loading = false,
  onSubmit,
  initialProduct = null,
  mode = 'create',
  seedRow = null,
}) {
  const isUpdate = mode === 'update'
  const [step, setStep] = useState(1)
  const [filters, setFilters] = useState(emptyFilters())
  const [products, setProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(false)
  const [currentProduct, setCurrentProduct] = useState(null)
  const [currentProductLoading, setCurrentProductLoading] = useState(false)
  const [selected, setSelected] = useState({})
  const [suppliers, setSuppliers] = useState([])
  const [supplierId, setSupplierId] = useState('')
  const [bundleInfo, setBundleInfo] = useState({})
  const { formError, setFormError, resetErrors } = useFieldErrors()

  const selectedLines = useMemo(() => Object.values(selected), [selected])
  const dirty = selectedLines.length > 0 || Boolean(supplierId) || step > 1

  useEffect(() => {
    if (!open) return
    setStep(1)
    resetErrors()
    setFilters(emptyFilters())
    setSelected({})
    setSupplierId('')
    setBundleInfo({})

    let cancelled = false
    setCurrentProduct(null)
    const seed = seedRow || initialProduct
    const loadCurrentProduct = isUpdate && Boolean(seedRow?.productId)
    setCurrentProductLoading(loadCurrentProduct)
    if (seed?.productId || seed?.id) {
      const id = seed.productId || seed.id
      setSelected({
        [id]: {
          productId: id,
          productName: seed.productName || seed.name || 'Item',
          itemCode: seed.itemCode || '',
          scale: seed.scale || 'unit',
          imageUrl: seed.imageUrl || null,
          quantity: '1',
          purchasePrice: '',
          sellingPrice: '',
          type: seed.type || '',
          prevPurchase: seed.purchasePrice,
          prevSelling: seed.sellingPrice,
        },
      })
    }

    if (loadCurrentProduct) {
      const id = seedRow.productId
      void fetchControlProductDetail(id).then((res) => {
        if (cancelled) return
        setCurrentProductLoading(false)
        if (!res.success) {
          setFormError('Could not load current prices. Close and reopen Update stock to retry.')
          return
        }
        const { purchasePrice, sellingPrice } = res.data
        setCurrentProduct(res.data)
        setSelected((prev) => prev[id] ? {
          ...prev,
          [id]: { ...prev[id], prevPurchase: purchasePrice, prevSelling: sellingPrice },
        } : prev)
      })
    }

    void fetchControlSuppliers().then((res) => {
      if (res.success) setSuppliers(res.items)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open reset
  }, [open, initialProduct?.id, seedRow?.productId])

  // Selected bundles: load recipe + component stock to show / enforce the max quantity.
  useEffect(() => {
    if (!open) return
    for (const row of selectedLines) {
      if (row.type !== PRODUCT_TYPES.BUNDLE || bundleInfo[row.productId]) continue
      void fetchControlProductDetail(row.productId).then((res) => {
        if (res.success) setBundleInfo((prev) => ({ ...prev, [row.productId]: bundleInfoFromDetail(res.data) }))
      })
    }
  }, [open, selectedLines, bundleInfo])

useEffect(() => {
  if (!open || isUpdate) return undefined
  let cancelled = false
  setProductsLoading(true)

  void (async () => {
    try {
      const res = await fetchControlProductOptions({
        categoryId: filters.categoryId || undefined,
        subcategoryId: filters.subcategoryId || undefined,
        q: filters.q || undefined,
        limit: 100,
      })
      if (cancelled) return

      const raw = res.success ? res.items : []
      const wantsVariants = filters.type === PRODUCT_TYPES.VARIANT

      // normal + bundle products
      let items = wantsVariants ? [] : raw.filter((p) => p.type !== PRODUCT_TYPES.VARIANT)
      if (filters.type && !wantsVariants) items = items.filter((p) => p.type === filters.type)
      if (filters.productId) items = items.filter((p) => p.id === filters.productId)

      // variant parents → expand into individual selectable SKUs
      const variantParents = raw.filter(
        (p) =>
          p.type === PRODUCT_TYPES.VARIANT &&
          (!filters.productId || p.id === filters.productId) &&
          (!filters.type || wantsVariants),
      )

if (variantParents.length) {
        const groups = await Promise.all(
          variantParents.map(async (parent) => {
            const detail = await fetchControlProductDetail(parent.id)
            const variants =
              detail.success && Array.isArray(detail.data?.variants) ? detail.data.variants : []
            return variants.map((v) => ({
              id: v.id,
              name: [parent.name, v.variantLabel || v.label].filter(Boolean).join(' - '),
              itemCode: v.itemCode || '',
              scale: v.scale || parent.scale || 'unit',
              type: PRODUCT_TYPES.SINGLE, // Adjustment bhi yahi use karta hai
              purchasePrice: v.purchasePrice ?? parent.purchasePrice,
              sellingPrice: v.sellingPrice ?? parent.sellingPrice,
              imageUrl: v.imageUrl || parent.imageUrl,
              parts: v.parts,
              quantity: v.quantity ?? v.stock,
            }))
          }),
        )
        if (cancelled) return
        items = [...items, ...groups.flat()]
      }

      if (filters.variantTypeId || filters.variantValueId) {
        items = items.filter((p) => {
          if (!p.parts?.length) return false
          const typeOk =
            !filters.variantTypeId ||
            p.parts.some((x) => (x.variantTypeId || x.typeId) === filters.variantTypeId)
          const valueOk =
            !filters.variantValueId ||
            p.parts.some((x) => (x.variantValueId || x.valueId) === filters.variantValueId)
          return typeOk && valueOk
        })
      }

      setProducts(items)
    } finally {
      if (!cancelled) setProductsLoading(false)
    }
  })()

  return () => {
    cancelled = true
  }
}, [open, filters, isUpdate])
  function toggleProduct(product) {
    setSelected((prev) => {
      const next = { ...prev }
      if (next[product.id]) {
        delete next[product.id]
      } else if (isUpdate) {
        return { [product.id]: lineFromProduct(product) }
      } else {
        next[product.id] = lineFromProduct(product)
      }
      return next
    })
  }

  function patchLine(id, patch) {
    setSelected((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }))
  }

  function goNext() {
    if (step !== 1) return
    if (!selectedLines.length) {
      setFormError('Select at least one item')
      return
    }
    const stockError = bundleStockError(selectedLines, bundleInfo)
    if (stockError) {
      setFormError(stockError)
      return
    }
    resetErrors()
    setStep(2)
  }

  function goBack() {
    resetErrors()
    setStep((s) => Math.max(1, s - 1))
  }

  async function handleSave() {
    if (!selectedLines.length) {
      setFormError('Select at least one item')
      setStep(1)
      return
    }
    const stockError = bundleStockError(selectedLines, bundleInfo)
    if (stockError) {
      setFormError(stockError)
      setStep(1)
      return
    }
    resetErrors()

    const payload = {
      supplierId: supplierId || undefined,
      lines: selectedLines.map((row) => ({
        productId: row.productId,
        scale: row.scale,
        quantity: Number(row.quantity) || 1,
        unitCost:
          row.purchasePrice === '' || row.purchasePrice == null
            ? undefined
            : Number(row.purchasePrice),
        sellingPrice:
          row.sellingPrice === '' || row.sellingPrice == null
            ? undefined
            : Number(row.sellingPrice),
      })),
    }

    try {
      const result = await onSubmit?.(payload)
      if (result?.success) onOpenChange?.(false)
      else setFormError(result?.error || 'Failed to save stock-in.')
    } catch (err) {
      setFormError(err?.message || 'Failed to save stock-in.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} dirty={dirty}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isUpdate ? 'Update stock' : 'Add New Stock'}</DialogTitle>
          <DialogDescription>
            {isUpdate
              ? 'Add quantity and optional price updates for this product.'
              : 'Add one or more items from the same supplier in a single stock-in.'}
          </DialogDescription>
        </DialogHeader>

        <nav className="flex gap-1 border-b border-border pb-0" aria-label="Stock-in steps">
          {STEPS.map((s) => {
            const done = step > s.id
            const active = step === s.id
            return (
              <div
                key={s.id}
                className={cn(
                  'flex-1 border-b-2 pb-2 text-center text-sm font-semibold transition-colors',
                  active ? 'text-slate-900' : done ? 'text-emerald-600' : 'text-slate-400',
                )}
                style={
                  active
                    ? { borderBottomColor: BRAND.purple, color: BRAND.purple }
                    : done
                      ? { borderBottomColor: '#16a34a' }
                      : undefined
                }
              >
                {s.label}
              </div>
            )
          })}
        </nav>

        {formError ? (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>
        ) : null}

        {step === 1 ? (
          <div className="space-y-4 pt-2">
            {!isUpdate ? (
              <div className="space-y-1.5">
                <Label>Company / Supplier</Label>
                <NativeSelect value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">Select supplier (optional)</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.companyName || s.name || s.id}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ) : null}

            {!isUpdate ? (
              <ControlCatalogFilters catalog={catalog} filters={filters} onChange={setFilters} />
            ) : null}

            <ProductStockPickerList
              products={isUpdate && seedRow ? [{
                ...seedRow,
                id: seedRow.productId || seedRow.id,
                purchasePrice: currentProduct?.purchasePrice,
                sellingPrice: currentProduct?.sellingPrice,
              }] : products}
              selected={selected}
              onToggle={toggleProduct}
              onLineChange={patchLine}
              bundleInfo={bundleInfo}
              loading={isUpdate ? currentProductLoading : productsLoading}
            />
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-3 pt-1">
            <p className="text-sm text-slate-600">
              Review {selectedLines.length} line(s)
              {supplierId ? ' for the selected supplier' : ''}, then save to update stock.
            </p>
            {/* Bundles: Stock In deducts recipe components (same as Edit Bundle top-up) */}
            {selectedLines.some((row) => row.type === PRODUCT_TYPES.BUNDLE) ? (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Bundle stock-in assembles finished units: component stock is deducted by the
                recipe. Save fails if any component has insufficient quantity.
              </p>
            ) : null}
            <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
              {selectedLines.map((row) => {
                const newPurchase =
                  row.purchasePrice === '' || row.purchasePrice == null
                    ? null
                    : Number(row.purchasePrice)
                const newSelling =
                  row.sellingPrice === '' || row.sellingPrice == null
                    ? null
                    : Number(row.sellingPrice)
                const purchaseChanged =
                  newPurchase != null && newPurchase !== row.prevPurchase
                const sellingChanged =
                  newSelling != null && newSelling !== row.prevSelling
                const formatPrice = (v) =>
                  v == null || !Number.isFinite(v) ? '--' : money(v)

                // Show current price whenever it exists (even 0), or when a new price was typed
                const showPurchase =
                  (row.prevPurchase != null && Number.isFinite(row.prevPurchase)) ||
                  purchaseChanged
                const showSelling =
                  (row.prevSelling != null && Number.isFinite(row.prevSelling)) ||
                  sellingChanged

                return (
                  <li
                    key={row.productId}
                    className="rounded-lg border border-border px-3 py-2 flex items-start gap-3"
                  >
                    <ProductImageCell src={row.imageUrl} name={row.productName} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 truncate" title={row.productName}>
                        {row.productName}
                      </p>
                      <p className="text-xs text-slate-500">
                        <span className="font-medium text-emerald-600">Qty {row.quantity}</span>{' '}
                        {row.type === PRODUCT_TYPES.BUNDLE && (
                          <span>· Bundle (assembles components)</span>
                        )}
                      </p>
                      {showPurchase ? (
                        <p className="text-xs text-slate-500">
                          Current purchase price: {formatPrice(row.prevPurchase)}
                          {purchaseChanged ? (
                            <span className="ml-1 text-emerald-600 font-medium">
                              → New: {formatPrice(newPurchase)}
                            </span>
                          ) : null}
                        </p>
                      ) : null}
                      {showSelling ? (
                        <p className="text-xs text-slate-500">
                          Current selling price: {formatPrice(row.prevSelling)}
                          {sellingChanged ? (
                            <span className="ml-1 text-emerald-600 font-medium">
                              → New: {formatPrice(newSelling)}
                            </span>
                          ) : null}
                        </p>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}

        <DialogFooter>
          {step > 1 ? (
            <Button type="button" variant="outline" onClick={goBack} disabled={loading}>
              <ChevronLeft className="size-4" />
              Back
            </Button>
          ) : (
            <DialogCancelButton disabled={loading} />
          )}
          {step < 2 ? (
            <Button type="button" variant="brand" onClick={goNext} disabled={loading || currentProductLoading}>
              Next
              <ChevronRight className="size-4" />
            </Button>
          ) : (
            <Button type="button" variant="brand" loading={loading} onClick={handleSave}>
              Save
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default AddStockInDialog
