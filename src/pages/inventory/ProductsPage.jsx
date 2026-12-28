import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpFromLine, Ban as BanIcon, Camera, Plus, Download } from 'lucide-react'
import { ImportItemsDialog } from '@/components/feature/products/ImportItemsDialog'
import { PrintBarcodeDialog } from '@/components/feature/products/PrintBarcodeDialog'
import { ProductFilters } from '@/components/feature/products/ProductFilters'
import { ProductTable } from '@/components/feature/products/ProductTable'
import { ScanItemDialog } from '@/components/feature/products/ScanItemDialog'
import { ProductDetailDialog } from '@/components/feature/products/ProductDetailDialog'
import { VariantSkusDialog } from '@/components/feature/products/VariantSkusDialog'
import { AddStockInDialog } from '@/components/feature/control/AddStockInDialog'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { DeleteEntityDialog } from '@/components/shared/DeleteEntityDialog'
import { ExportCsvButton } from '@/components/shared/ExportCsvButton'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { useAppDispatch } from '@/rtk/hooks'
import { asResult } from '@/rtk/asResult'
import { createMovement as createMovementThunk } from '@/rtk/features/control/controlSlice'
import { useDebouncedSearch } from '@/hooks/shared/useDebouncedSearch'
import { useProducts } from '@/hooks/inventory/useProducts'
import { BRAND } from '@/lib/constants'
import { PRODUCT_STATUS, PRODUCT_TYPES, mapProduct } from '@/lib/products/mapProduct'
import { MOVEMENT_TYPES } from '@/lib/control/mapStockMovement'
import { PATHS } from '@/router/paths'
import { toastError, toastSuccess } from '@/lib/toast'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'
import { useMatchingSelection } from '@/hooks/shared/useMatchingSelection'

export function ProductsPage() {
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const {
    items,
    pagination,
    filters,
    loading,
    mutating,
    error,
    catalog,
    selectedCategorySubs,
    updateFilters,
    setPage,
    setProductStatus,
    deleteProduct,
    fetchProductDeleteInfo,
    importProducts,
    scanBarcode,
    fetchProductDetail,
    fetchBarcodePng,
    exportCsv,
    reload,
  } = useProducts()

  const { localQ, onSearchChange } = useDebouncedSearch(updateFilters)

  const [importOpen, setImportOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [printTarget, setPrintTarget] = useState(null)
  const [statusTarget, setStatusTarget] = useState(null)
  const [statusUpdatingId, setStatusUpdatingId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteInfo, setDeleteInfo] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [bulkDeleteLoading, setBulkDeleteLoading] = useState(false)
  // Per-id eligibility for bulk permanent delete (same rules as single Remove dialog)
  const [bulkDeleteInfos, setBulkDeleteInfos] = useState([])
const [bulkIds, setBulkIds] = useState([])
  // Add Stock → Stock In dialog, pre-seeded with the catalog row
  const [stockOpen, setStockOpen] = useState(false)
  const [stockProduct, setStockProduct] = useState(null)
  const [stockSaving, setStockSaving] = useState(false)

  // Variant parent → View opens per-SKU stock / pricing modal
  const [detailProduct, setDetailProduct] = useState(null)
  const [variantsTarget, setVariantsTarget] = useState(null)

  const activeParents = (catalog.parents || []).filter((row) => row.isActive !== false)
  const activeSubs = (selectedCategorySubs || []).filter((row) => row.isActive !== false)

  const selection = useMatchingSelection({
  total: pagination?.total ?? 0,
  items,
  resetKey: JSON.stringify([
    filters.q, filters.type, filters.status,
    filters.categoryId, filters.subcategoryId, filters.productId,
    filters.variantTypeId, filters.variantValueId,
  ]),
})

// Saare matching products (har page) laata hai, same filters ke saath
async function fetchAllMatchingProducts() {
  const all = []
  let pageNo = 1
  for (;;) {
    const res = await apiClient.get(endpoints.products.list, {
      page: pageNo,
      limit: 50,
      q: filters.q || undefined,
      type: filters.type || undefined,
      categoryId: filters.categoryId || undefined,
      subcategoryId: filters.subcategoryId || undefined,
      productId: filters.productId || undefined,
      variantTypeId: filters.variantTypeId || undefined,
      variantValueId: filters.variantValueId || undefined,
      status: filters.status || 'active',
    })
    if (!res.success) throw new Error(res.error || 'Failed to load products')
    const data = res.data || {}
    const rows = Array.isArray(data.items) ? data.items : []
    all.push(...rows.map(mapProduct))
    if (!rows.length || pageNo >= (data.pagination?.pageCount || 1)) break
    pageNo += 1
  }
  return all
}

async function resolveSelectedProducts() {
  const all = await fetchAllMatchingProducts()
  return selection.selectAllMatching
    ? all.filter((p) => !selection.deselectedIds.has(p.id))
    : all.filter((p) => selection.selectedIds.has(p.id))
}

async function resolveSelectedIds() {
  if (!selection.selectAllMatching) return [...selection.selectedIds]
  return (await resolveSelectedProducts()).map((p) => p.id)
}

  // Bundle → Edit Bundle page; items → Edit Item page
  function handleEdit(row) {
    if (!row?.id) return
    if (row.type === PRODUCT_TYPES.BUNDLE) {
      navigate(PATHS.inventory.bundlesEdit(row.id))
      return
    }
    navigate(PATHS.inventory.productsEdit(row.id))
  }

  function handleAddStock(row) {
    if (!row?.id) return
    setStockProduct(row)
    setStockOpen(true)
  }

  async function handleStockInSubmit(body) {
    setStockSaving(true)
    try {
      const result = await asResult(
        dispatch(
          createMovementThunk({ movementType: MOVEMENT_TYPES.IN, body }),
        ).unwrap(),
      )
      if (result.success) {
        toastSuccess('Stock added')
        void reload()
      } else {
        toastError(result.error || 'Stock-in failed')
      }
      return result
    } finally {
      setStockSaving(false)
    }
  }

  async function applyProductStatus(row, status) {
    if (!row?.id) return
    setStatusUpdatingId(row.id)
    try {
      const result = await setProductStatus(row.id, status)
      if (!result.success) toastError(result.error || 'Status update failed')
      else
        toastSuccess(
          status === PRODUCT_STATUS.INACTIVE ? 'Product deactivated' : 'Product activated',
        )
    } finally {
      setStatusUpdatingId(null)
    }
  }

  function handleStatusChange(row, status) {
    if (!row?.id || row.status === status) return
    if (status === PRODUCT_STATUS.INACTIVE) {
      setStatusTarget(row)
      return
    }
    void applyProductStatus(row, status)
  }

  async function handleConfirmDeactivate() {
    if (!statusTarget?.id) return
    await applyProductStatus(statusTarget, PRODUCT_STATUS.INACTIVE)
    setStatusTarget(null)
  }

  async function openDelete(row) {
    if (!row?.id) return
    setDeleteTarget(row)
    setDeleteInfo(null)
    setDeleteLoading(true)
    try {
      const result = await fetchProductDeleteInfo(row.id)
      if (result.success) setDeleteInfo(result.data)
    } finally {
      setDeleteLoading(false)
    }
  }

  async function handleDeactivateFromDelete() {
    if (!deleteTarget?.id) return
    setDeleteLoading(true)
    try {
      if (!selection.selectAllMatching && selection.isRowSelected(deleteTarget.id)) {
  selection.toggleRow(deleteTarget.id)
}
      if (result.success) {
        toastSuccess('Product deactivated')
        setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id))
        setDeleteTarget(null)
        setDeleteInfo(null)
      } else {
        toastError(result.error || 'Deactivate failed')
      }
    } finally {
      setDeleteLoading(false)
    }
  }

  async function handlePermanentDelete() {
    if (!deleteTarget?.id) return
    setDeleteLoading(true)
    try {
      const result = await deleteProduct({ id: deleteTarget.id, permanent: true })
      if (result.success) {
        toastSuccess('Product permanently deleted')
        setDeleteTarget(null)
        setDeleteInfo(null)
        if (!selection.selectAllMatching && selection.isRowSelected(deleteTarget.id)) {
  selection.toggleRow(deleteTarget.id)
}
      } else {
        toastError(result.error || 'Permanent delete failed')
      }
    } finally {
      setDeleteLoading(false)
    }
  }

 async function openBulkDelete() {
  if (!selection.selectedCount) return
  setBulkDeleteOpen(true)
  setBulkDeleteInfos([])
  setBulkIds([])
  setBulkDeleteLoading(true)
  try {
    const ids = await resolveSelectedIds()
    setBulkIds(ids)
    const results = await Promise.all(
      ids.map(async (id) => {
        const result = await fetchProductDeleteInfo(id)
        return {
          id,
          found: Boolean(result.success && result.data?.found !== false),
          canPermanentDelete: Boolean(result.success && result.data?.canPermanentDelete),
          reason: result.success ? result.data?.reason : result.error,
        }
      }),
    )
    setBulkDeleteInfos(results)
  } catch (err) {
    toastError(err?.message || 'Failed to load selected products')
    setBulkDeleteOpen(false)
  } finally {
    setBulkDeleteLoading(false)
  }
}

  async function handleBulkDeactivate() {
    if (!bulkIds.length) return
    setBulkDeleting(true)
    try {
      let ok = 0
      let failed = 0
     for (const id of bulkIds) {
        const result = await deleteProduct({ id, permanent: false })
        if (result.success) ok += 1
        else failed += 1
      }
    selection.toggleAllMatching(false)
      setBulkDeleteOpen(false)
      setBulkDeleteInfos([])
      void reload()
      if (ok && !failed) toastSuccess(`Deactivated ${ok} product${ok === 1 ? '' : 's'}`)
      else if (ok && failed) toastSuccess(`Deactivated ${ok}; ${failed} failed`)
      else toastError('Could not deactivate selected products')
    } finally {
      setBulkDeleting(false)
    }
  }

  async function handleBulkPermanentDelete() {
   if (!bulkIds.length || !bulkCanPermanentDelete)return
    setBulkDeleting(true)
    try {
      let ok = 0
      let failed = 0
      for (const id of selectedIds) {
        const result = await deleteProduct({ id, permanent: true })
        if (result.success) ok += 1
        else failed += 1
      }
      setSelectedIds([])
      setBulkDeleteOpen(false)
      setBulkDeleteInfos([])
      void reload()
      if (ok && !failed) toastSuccess(`Permanently deleted ${ok} product${ok === 1 ? '' : 's'}`)
      else if (ok && failed) toastSuccess(`Deleted ${ok}; ${failed} failed`)
      else toastError('Could not permanently delete selected products')
    } finally {
      setBulkDeleting(false)
    }
  }

  const deleteIsActive =
    deleteTarget?.status !== PRODUCT_STATUS.INACTIVE && deleteTarget?.status !== 'close'
  const canPermanentDelete = Boolean(deleteInfo?.canPermanentDelete)

 const bulkCount = bulkIds.length || selection.selectedCount
  const bulkInfosReady = bulkDeleteInfos.length === bulkCount && bulkCount > 0
  const bulkCanPermanentDelete =
    bulkInfosReady && bulkDeleteInfos.every((row) => row.canPermanentDelete)
  const bulkBlockedCount = bulkDeleteInfos.filter((row) => !row.canPermanentDelete).length
  const bulkHardDisabledReason = !bulkInfosReady
    ? 'Checking whether permanent delete is allowed…'
    : bulkBlockedCount > 0
      ? bulkDeleteInfos.find((row) => !row.canPermanentDelete)?.reason ||
        `${bulkBlockedCount} selected product(s) cannot be permanently deleted (POS sales, bundle, or stock). Deactivate instead.`
      : 'Linked records block permanent delete.'
  const bulkDescription = bulkCount
    ? bulkCanPermanentDelete
      ? `${bulkCount} selected product${bulkCount === 1 ? '' : 's'} can be deactivated (keeps history) or permanently removed when unused (no POS sales, not in a bundle, no stock).`
      : `${bulkCount} selected product${bulkCount === 1 ? '' : 's'}: deactivate hides them from active lists and POS sync. Permanent delete is blocked for ${bulkBlockedCount || 'some'} item(s) used in sales, a bundle, or with stock still on hand.`
    : null

async function handleExport() {
  let barcodes
  if (selection.selectedCount > 0) {
    try {
      const picked = await resolveSelectedProducts()
      barcodes = picked.map((p) => p.barcode).filter(Boolean)
    } catch (err) {
      toastError(err?.message || 'Failed to load selected products')
      return
    }
    if (!barcodes.length) {
      toastError('Selected products have no barcode to export')
      return
    }
  }
  const result = await exportCsv(barcodes ? { barcodes } : undefined)
  if (result.success) toastSuccess(`Exported ${result.data.exported} products (Excel)`)
  else toastError(result.error || 'Export failed')
}

  async function handleImport(rows) {
    const result = await importProducts(rows)
    if (result.success) {
      const imported = result.data?.imported ?? rows.length
      const failed = result.data?.failed || 0
      toastSuccess(
        failed
          ? `Imported ${imported}; ${failed} row(s) skipped`
          : `Imported ${imported} products`,
      )
      if (failed && result.data?.errors?.[0]) {
        toastError(result.data.errors[0])
      }
    } else {
      toastError(result.error || 'Import failed')
    }
    return result
  }

  async function handleScanOpenProduct(found) {
    if (!found?.id) return
    // Scan may return single or bundle — reuse edit split
    handleEdit({ id: found.id, type: found.type || PRODUCT_TYPES.SINGLE })
  }

  return (
    <div className="space-y-5 pb-8 sm:space-y-6">
      <MotionHeader>
        <PageHeader
          title="Product Management"
          description="Browse like POS — search, pick a category, then subcategory (if any), then manage items"
          actions={
            <>
              <Button
                type="button"
                variant="brand"
                className="h-10 rounded-lg"
                onClick={() => navigate(PATHS.inventory.productsNew)}
              >
                <Plus className="size-4" />
                Add Item
              </Button>
              <Button
                type="button"
                variant="brand"
                className="h-10 rounded-lg"
                onClick={() => navigate(PATHS.inventory.bundles)}
              >
                <Plus className="size-4" />
                Bundle
              </Button>
                            <Button
                type="button"
                variant="outline"
                className="h-10 cursor-pointer rounded-lg text-slate-900 border-slate-200 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
                onClick={() => setImportOpen(true)}
              >
                <ArrowUpFromLine className="size-4" />
                Import
              </Button>
              
              <Button
                type="button"
                variant="outline"
                className="cursor-pointer text-slate-900 border-slate-200 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
                loading={mutating}
                onClick={handleExport}
              >
                <Download className="size-4" />
                Export
              </Button>
              
              <Button
                type="button"
                variant="outline"
                className="h-10 cursor-pointer rounded-lg text-slate-900 border-slate-200 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
                onClick={() => setScanOpen(true)}
              >
                <Camera className="size-4" />
                Scan
              </Button>
            </>
          }
        />
      </MotionHeader>

      {error ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-100">
          {error}
        </p>
      ) : null}

      <MotionReveal delay={0.04}>
        <ProductFilters
          q={localQ}
          type={filters.type || ''}
          status={filters.status || 'active'}
          categoryId={filters.categoryId || ''}
          subcategoryId={filters.subcategoryId || ''}
          productId={filters.productId || ''}
          variantTypeId={filters.variantTypeId || ''}
          variantValueId={filters.variantValueId || ''}
          categories={activeParents}
          subcategories={activeSubs}
          onSearchChange={onSearchChange}
          onChange={updateFilters}
        />
      </MotionReveal>

      <MotionReveal delay={0.08}>
        <ProductTable
          items={items}
          loading={loading}
          pagination={pagination}
          statusUpdatingId={statusUpdatingId}
          selectedCount={selection.selectedCount}
          isRowSelected={selection.isRowSelected}
          onToggleRow={selection.toggleRow}
          allVisibleSelected={selection.allVisibleSelected}
          someVisibleSelected={selection.someVisibleSelected}
          onToggleAllMatching={selection.toggleAllMatching}
          onClearSelection={() => selection.toggleAllMatching(false)}
          bulkDeleting={bulkDeleting}
          onBulkDelete={openBulkDelete}
          onPageChange={setPage}
          onPageSizeChange={(limit) => updateFilters({ limit })}
          onEdit={handleEdit}
          onAddStock={handleAddStock}
          onView={id => setDetailProduct(items.find(item => item.id === id))}
          onPrintBarcode={setPrintTarget}
          onBlock={(row) => handleStatusChange(row, PRODUCT_STATUS.INACTIVE)}
          onUnblock={(row) => handleStatusChange(row, PRODUCT_STATUS.ACTIVE)}
          onDelete={openDelete}
          onViewVariants={setVariantsTarget}
        />
      </MotionReveal>

      {detailProduct && <ProductDetailDialog product={detailProduct} onClose={() => setDetailProduct(null)} />}

      <VariantSkusDialog
        open={Boolean(variantsTarget)}
        onOpenChange={(open) => {
          if (!open) setVariantsTarget(null)
        }}
        product={variantsTarget}
        fetchProductDetail={fetchProductDetail}
      />

      <AddStockInDialog
        open={stockOpen}
        onOpenChange={(open) => {
          setStockOpen(open)
          if (!open) setStockProduct(null)
        }}
        catalog={catalog}
        loading={stockSaving}
        onSubmit={handleStockInSubmit}
        initialProduct={stockProduct}
      />

      <ImportItemsDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        loading={mutating}
        onSubmit={handleImport}
      />

      <ScanItemDialog
        open={scanOpen}
        onOpenChange={setScanOpen}
        loading={mutating}
        onScan={scanBarcode}
        onOpenProduct={handleScanOpenProduct}
      />

      <PrintBarcodeDialog
        open={Boolean(printTarget)}
        onOpenChange={(open) => {
          if (!open) setPrintTarget(null)
        }}
        product={printTarget}
        fetchBarcodePng={fetchBarcodePng}
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null)
        }}
        title="Deactivate product?"
        description={
          statusTarget
            ? statusTarget.type === PRODUCT_TYPES.BUNDLE
              ? `${statusTarget.name || 'This bundle'} will be inactive. Remaining bundle stock is dissolved and returned to component items.`
              : `${statusTarget.name || 'This product'} will be inactive (hidden from active lists and POS sync). You can activate it again later.`
            : undefined
        }
        confirmLabel="Deactivate"
        variant="warning"
        icon={BanIcon}
        loading={mutating}
        onConfirm={handleConfirmDeactivate}
      />

      {/* Bulk remove — same DeleteEntityDialog as single (deactivate + optional permanent) */}
      <DeleteEntityDialog
        open={bulkDeleteOpen}
        onOpenChange={(open) => {
          if (!open && !bulkDeleting) {
            setBulkDeleteOpen(false)
            setBulkDeleteInfos([])
          }
        }}
        title={
          bulkCount === 1
            ? 'Remove selected product?'
            : `Remove ${bulkCount} selected products?`
        }
        description={bulkDescription}
        softLabel="Deactivate selected"
        softHint="Hides from active lists and POS sync. You can activate them again later."
        hardLabel="Permanently delete"
        showSoftAction
        canHardDelete={bulkCanPermanentDelete}
        hardDisabledReason={bulkHardDisabledReason}
        loading={bulkDeleting || bulkDeleteLoading || mutating}
        onSoftDelete={handleBulkDeactivate}
        onHardDelete={handleBulkPermanentDelete}
      />

      <DeleteEntityDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null)
            setDeleteInfo(null)
          }
        }}
        entityName={deleteTarget?.name}
        description={
          deleteTarget
            ? deleteIsActive
              ? `${deleteTarget.name || 'This product'} can be deactivated (keeps history) or permanently removed when unused (no POS sales, not in a bundle, no stock).`
              : `${deleteTarget.name || 'This product'} is inactive. ${canPermanentDelete
                ? 'You can permanently remove it from the catalog.'
                : 'Permanent delete is blocked (bundle, POS invoice/return, or stock). Deactivate instead.'
              }`
            : null
        }
        softLabel="Deactivate"
        softHint="Hides from active lists and POS sync. You can activate it again later."
        hardLabel="Permanently delete"
        showSoftAction={deleteIsActive}
        canHardDelete={canPermanentDelete}
        hardDisabledReason={
          deleteInfo?.reason ||
          'Permanent delete blocked (bundle, POS sales, or stock). Deactivate instead.'
        }
        loading={deleteLoading || mutating}
        onSoftDelete={handleDeactivateFromDelete}
        onHardDelete={handlePermanentDelete}
      />
    </div>
  )
}
