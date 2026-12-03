import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogCancelButton,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { WholeNumberInput } from '@/components/shared/WholeNumberInput'
import { ControlCatalogFilters } from '@/components/feature/control/ControlCatalogFilters'
import { ProductStockPickerList } from '@/components/feature/control/ProductStockPickerList'
import { NativeSelect } from '@/components/ui/select'
import { FieldError } from '@/components/shared/FieldError'
import { BRAND, MAX_QUANTITY } from '@/lib/constants'
import { PRODUCT_TYPES } from '@/lib/products/mapProduct'
import { CONTROL_SOURCES } from '@/lib/control/controlTabs'
import { DAMAGED_LOCATIONS, MOVEMENT_TYPES } from '@/lib/control/mapStockMovement'
import { fieldErrorClass } from '@/lib/validation/fieldErrors'
import { useFieldErrors } from '@/hooks/shared/useFieldErrors'
import {
  fetchControlProductDetail,
  fetchControlProductOptions,
  fetchControlSuppliers,
  fetchEmployeeLookups,
} from '@/hooks/inventory/useInventoryControl'
import { useFormBaseline } from '@/hooks/shared/useFormBaseline'

const OPERATIONS = {
  IN: 'in',
  OUT: 'out',
}

const OUT_REASONS = {
  DAMAGED: MOVEMENT_TYPES.DAMAGED,
  EXPIRED: MOVEMENT_TYPES.EXPIRED,
  OTHER: MOVEMENT_TYPES.OTHER,
}

const emptyFilters = () => ({
  q: '',
  categoryId: '',
  subcategoryId: '',
  productId: '',
  variantTypeId: '',
  variantValueId: '',
  type: '',
})

// Add Adjustment — catalog cascade, operation in/out, conditional stock-out reasons.
export function AdjustmentDialog({
  open,
  onOpenChange,
  catalog,
  loading = false,
  onSubmit,
}) {

  const [products, setProducts] = useState([])
  const [filters, setFilters] = useState(emptyFilters())
  const [productsLoading, setProductsLoading] = useState(false)
  const [selected, setSelected] = useState({})
  const [quantity, setQuantity] = useState('1')

const lines = useMemo(
    () =>
      Object.values(selected).map((l) => ({
        productId: l.productId,
        qty: Number(quantity),
      })),
    [selected, quantity],
  )
  const [operation, setOperation] = useState(OPERATIONS.IN)
  const [outReason, setOutReason] = useState(OUT_REASONS.DAMAGED)
  const [notes, setNotes] = useState('')
  
  const [damagedByUserId, setDamagedByUserId] = useState('')
  const [damagedLocation, setDamagedLocation] = useState('warehouse')
  const [employees, setEmployees] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [supplierId, setSupplierId] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const { fieldErrors, formError, setFormError, resetErrors, clearField, applyErrors } =
    useFieldErrors()
  const { captureBaseline, isDirty } = useFormBaseline(open)
  const [saving, setSaving] = useState(false)
  const saveRef = useRef(null)
  const formSnapshot = useMemo(
    () => ({ filters, selected, operation, outReason, notes, quantity}),
    [filters, selected, operation, outReason, notes,quantity],
  )
  useEffect(() => {
    if (!open) return
    resetErrors()
    setOperation(OPERATIONS.IN)
    setOutReason(OUT_REASONS.DAMAGED)
    setNotes('')
    setQuantity('1')       
    setDamagedByUserId('')
    setDamagedLocation('warehouse')
    setSupplierId('')
    setExpiresAt('')
    setFilters(emptyFilters())
    setSelected({})
    captureBaseline(formSnapshot)
    void fetchEmployeeLookups().then((res) => {
      if (res.success) setEmployees(res.items)
    })
    void fetchControlSuppliers().then((res) => {
      if (res.success) setSuppliers(res.items)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset on open
  }, [open])

 useEffect(() => {
    if (!open) return undefined
    let cancelled = false
    setProductsLoading(true)

    void (async () => {
      const res = await fetchControlProductOptions({
        categoryId: filters.categoryId || undefined,
        subcategoryId: filters.subcategoryId || undefined,
        q: filters.q || undefined,
        limit: 100,
      })
      if (cancelled) return

      const raw = res.success ? res.items : []
      let items = raw.filter((p) => p.type !== PRODUCT_TYPES.VARIANT)
      if (filters.type) items = items.filter((p) => p.type === filters.type)

      if (filters.productId) {
        const parent = raw.find((p) => p.id === filters.productId)
        if (parent?.type === PRODUCT_TYPES.VARIANT) {
          const detail = await fetchControlProductDetail(filters.productId)
          if (cancelled) return
          const variants =
            detail.success && Array.isArray(detail.data?.variants) ? detail.data.variants : []
          items = variants.map((v) => ({
            id: v.id,
            name: v.variantLabel || v.label || parent.name,
            itemCode: v.itemCode || '',
            type: PRODUCT_TYPES.SINGLE, 
             imageUrl: v.imageUrl || parent.imageUrl,
            parts: v.parts,
            quantity: v.quantity ?? v.stock,
          }))
        } else {
          items = items.filter((p) => p.id === filters.productId)
        }
      }

      if (filters.variantTypeId || filters.variantValueId) {
        items = items.filter((p) => {
          if (!p.parts?.length) return true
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
      setProductsLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [open, filters])

    const toggleProduct = (p) =>
    setSelected((prev) => {
      const next = { ...prev }
      if (next[p.id]) delete next[p.id]
      else
        next[p.id] = {
          productId: p.id,
          productName: p.productName || p.name || 'Item',
          quantity: '1',
        }
      return next
    })

  const patchLine = (id, patch) =>
    setSelected((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }))

  function validate() {
    const errors = {}
if (!lines.length) errors.items = 'Select at least one item'
const qty = Number(quantity)
if (!Number.isFinite(qty) || qty === 0) errors.quantity = 'Enter a non-zero quantity'
else if (operation === OPERATIONS.OUT && qty < 0)
  errors.quantity = 'Stock out quantity must be positive'

else if (operation === OPERATIONS.OUT && lines.some((l) => l.qty < 0))
  errors.items = 'Stock out quantity must be positive'
    if (!notes.trim() || notes.trim().length < 3) {
      errors.notes = 'Notes are required (min 3 characters)'
    }
    if (operation === OPERATIONS.OUT && outReason === OUT_REASONS.DAMAGED) {
      if (!damagedByUserId) errors.damagedByUserId = 'Select who reported the damage'
      if (!damagedLocation) errors.damagedLocation = 'Select where damage occurred'
    }
    if (operation === OPERATIONS.OUT && outReason === OUT_REASONS.EXPIRED) {
      if (!expiresAt) errors.expiresAt = 'Expiry date is required'
    }
    return errors
  }

  async function handleSave() {
    if (saveRef.current || loading) return
    const errors = validate()
    if (Object.keys(errors).length) {
      applyErrors(errors, {}, Object.keys(errors))
      return
    }
    resetErrors()
    saveRef.current = true
    setSaving(true)
    const reasonText = notes.trim()

   // If one call fails, throw an error; it will show up in the catch block

    const submit = async (payload) => {
      const r = await onSubmit?.(payload)
      if (!r?.success) throw new Error(r?.error || 'Save failed')
    }

    try {
      if (operation === OPERATIONS.IN) {
        const positive = lines.filter((l) => l.qty > 0)
        const negative = lines.filter((l) => l.qty < 0)

        if (positive.length) {
          await submit({
            kind: 'stock_in',
            supplierId: supplierId || undefined,
            lines: positive.map((l) => ({
              productId: l.productId,
              quantity: l.qty,
              reason: reasonText,
              controlSource: CONTROL_SOURCES.ADJUSTMENT,
            })),
          })
        }

        for (const l of negative) {
          await submit({
            kind: 'movement',
            movementType: MOVEMENT_TYPES.ADJUSTMENT,
            body: { productId: l.productId, quantity: l.qty, reason: reasonText },
          })
        }
      } else {
        for (const l of lines) {
          let body = { productId: l.productId, quantity: l.qty, reason: reasonText }
          if (outReason === OUT_REASONS.DAMAGED) {
            body = { ...body, damagedByUserId, damagedLocation }
          } else if (outReason === OUT_REASONS.EXPIRED) {
            body = { ...body, expiresAt, supplierId: supplierId || undefined }
          } else {
            body = { ...body, quantity: -Math.abs(l.qty) }
          }
          await submit({ kind: 'movement', movementType: outReason, body })
        }
      }
      onOpenChange?.(false)
    } catch (err) {
      setFormError(err?.message || 'Save failed')
    } finally {
      saveRef.current = false
      setSaving(false)
    }
  }
  

  return (
    <Dialog open={open} onOpenChange={onOpenChange} dirty={isDirty(formSnapshot)}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add adjustment</DialogTitle>
          <DialogDescription>
            Choose product details, operation, and required notes. Stock-out uses damaged, expired,
            or other reasons.
          </DialogDescription>
        </DialogHeader>

        {formError ? (
          <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>
        ) : null}

                 <div className="space-y-4">
          <ControlCatalogFilters catalog={catalog} filters={filters} onChange={setFilters} />
          <ProductStockPickerList
            mode="adjustment"
            products={products}
            selected={selected}
            onToggle={toggleProduct}
            onLineChange={patchLine}
            loading={productsLoading}
          />
          <FieldError message={fieldErrors.items} />
        </div>

                <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Operation</Label>
            <NativeSelect value={operation} onChange={(e) => setOperation(e.target.value)}>
              <option value={OPERATIONS.IN}>Stock In</option>
              <option value={OPERATIONS.OUT}>Stock Out</option>
            </NativeSelect>
          </div>

          {operation === OPERATIONS.OUT ? (
            <div className="space-y-1.5">
              <Label>Reason</Label>
              <NativeSelect value={outReason} onChange={(e) => setOutReason(e.target.value)}>
                <option value={OUT_REASONS.DAMAGED}>Damaged</option>
                <option value={OUT_REASONS.EXPIRED}>Expired</option>
                <option value={OUT_REASONS.OTHER}>Others</option>
              </NativeSelect>
            </div>
          ) : null}

           <div className="space-y-1.5">
            <Label>Quantity</Label>
              <WholeNumberInput
              allowNegative={operation === OPERATIONS.IN}
              min={operation === OPERATIONS.IN ? -MAX_QUANTITY : 1}
              max={MAX_QUANTITY}
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value)
                clearField('quantity')
              }}
              aria-invalid={Boolean(fieldErrors.quantity)}
              className={fieldErrorClass(fieldErrors.quantity)}
            />
            <FieldError message={fieldErrors.quantity} />
          </div>
  

        </div>
        {operation === OPERATIONS.OUT && outReason === OUT_REASONS.DAMAGED ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Damaged by</Label>
              <NativeSelect
                value={damagedByUserId}
                onChange={(e) => setDamagedByUserId(e.target.value)}
                aria-invalid={Boolean(fieldErrors.damagedByUserId)}
                className={fieldErrorClass(fieldErrors.damagedByUserId)}
              >
                <option value="">Select employee</option>
                {employees.map((emp) => (
                  <option key={emp.userId} value={emp.userId}>
                    {emp.fullName || emp.email}
                  </option>
                ))}
              </NativeSelect>
              <FieldError message={fieldErrors.damagedByUserId} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Where damaged</Label>
              <NativeSelect
                value={damagedLocation}
                onChange={(e) => setDamagedLocation(e.target.value)}
              >
                {DAMAGED_LOCATIONS.map((loc) => (
                  <option key={loc.value} value={loc.value}>
                    {loc.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
        ) : null}

        {operation === OPERATIONS.OUT && outReason === OUT_REASONS.EXPIRED ? (
          // Manual expired is the supported flow (no expiry capture on stock-in).
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Expired date</Label>
              <input
                type="date"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
              <FieldError message={fieldErrors.expiresAt} />
            </div>
            <div className="space-y-1.5">
              <Label>Company / Supplier</Label>
              <NativeSelect value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">Optional</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.companyName || s.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label>Notes</Label>
          <Textarea
            rows={3}
            value={notes}
            placeholder="Why are you recording this adjustment?"
            onChange={(e) => {
              setNotes(e.target.value)
              clearField('notes')
            }}
            aria-invalid={Boolean(fieldErrors.notes)}
            className={fieldErrorClass(fieldErrors.notes)}
          />
          <FieldError message={fieldErrors.notes} />
        </div>

        <DialogFooter>
          <DialogCancelButton disabled={loading || saving} />
          <Button
            type="button"
            className="text-white"
            style={{ background: BRAND.purple }}
            loading={loading || saving}
            onClick={handleSave}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default AdjustmentDialog
