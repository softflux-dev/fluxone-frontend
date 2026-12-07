import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, ListChecks, TagIcon, X } from 'lucide-react'
import {
  ProductImageCell,
  ProductTypePill,
} from '@/components/feature/products/ProductStatusToggle'
import { CatalogCascadeFilters } from '@/components/shared/CatalogCascadeFilters'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { EmptyState } from '@/components/shared/EmptyState'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { PageHeader } from '@/components/shared/PageHeader'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { TruncatedText } from '@/components/shared/TruncatedText'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePagination,
  TableRow,
  TableScroll,
  TableSelectCell,
  TableSelectHead,
} from '@/components/ui/table'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'
import { useProducts } from '@/hooks/inventory/useProducts'
import { useClientPagination } from '@/hooks/shared/useClientPagination'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { useDebouncedSearch } from '@/hooks/shared/useDebouncedSearch'
import { usePermissions } from '@/hooks/shared/usePermissions'
import { formatDateTime } from '@/lib/formatDateTime'
import { displayItemCode } from '@/lib/formatDisplayId'
import { toastError, toastSuccess } from '@/lib/toast'

const ALL_STATUS = 'all'

const STATUS_OPTIONS = [
  { id: ALL_STATUS, label: 'All Status' },
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'superseded', label: 'Overridden' },
]

// Real statuses (everything except "All Status") — used when "All Status" is selected
const REAL_STATUSES = STATUS_OPTIONS.filter((s) => s.id !== ALL_STATUS).map((s) => s.id)

const STATUS_LABELS = Object.fromEntries(STATUS_OPTIONS.map((s) => [s.id, s.label]))

const STATUS_STYLES = {
  pending: 'border-amber-200 bg-amber-50 text-amber-700',
  approved: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  rejected: 'border-red-200 bg-red-50 text-red-700',
  superseded: 'border-slate-200 bg-slate-100 text-slate-600',
}

const INITIAL_FILTERS = {
  q: '',
  from: '',
  to: '',
  categoryId: '',
  subcategoryId: '',
  productId: '',
  variantTypeId: '',
  variantValueId: '',
  status: ALL_STATUS,
}

function productDisplayName(row) {
  return [row.name, row.variantLabel].filter(Boolean).join(' - ') || 'Product'
}

function changedByRoleLabel(row) {
  return row.changedByDesignation || row.changedByRole || row.deviceId || '—'
}

function StatusPill({ status }) {
  const label = STATUS_LABELS[status] || status || '—'
  const style = STATUS_STYLES[status] || 'border-slate-200 bg-slate-100 text-slate-600'
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}
    >
      {label}
    </span>
  )
}

function PriceChangeDisplay({ oldPrice, newPrice, changeCount, format }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs leading-none">
        <span className="inline-flex items-center gap-1 text-slate-500">
          <span>Previous:</span>
          <span className="line-through">{format(oldPrice)}</span>
        </span>
        <ArrowRight className="size-3 shrink-0 text-slate-400" />
        <span className="inline-flex items-center gap-1 text-slate-500">
          <span>New:</span>
          <span className="text-sm font-bold text-slate-900">{format(newPrice)}</span>
        </span>
      </div>

      {changeCount > 1 && (
        <Badge
          variant="warning"
          className="!px-1.5 !py-0.5 !text-[10px] !font-medium !leading-none"
        >
          {changeCount} changes combined
        </Badge>
      )}
    </div>
  )
}

// Per-row Reject (cross) / Approve (check) icon buttons. They open the same confirm dialog as the bulk buttons.
function PricingRowActions({ row, name, disabled, onApprove, onReject }) {
  return (
    <div className="flex items-center justify-center gap-1">
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="size-8 cursor-pointer text-red-600 hover:bg-red-50 hover:text-red-700"
        title="Reject price change"
        aria-label={`Reject price change for ${name}`}
        disabled={disabled}
        onClick={() => onReject?.(row)}
      >
        <X className="size-4" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="size-8 cursor-pointer text-emerald-600 hover:bg-emerald-50 hover:text-emerald-800"
        title="Approve price change"
        aria-label={`Approve price change for ${name}`}
        disabled={disabled}
        onClick={() => onApprove?.(row)}
      >
        <Check className="size-4" />
      </Button>
    </div>
  )
}

// IM reviews Local Admin (POS) price changes: product, old -> new price, units sold in the window.
export function PricingApprovalsPage() {
  const { format } = useCurrency()
  const { can } = usePermissions()
  const canResolve = can('items:write')

  const { catalog } = useProducts(undefined, { skipList: true })
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const updateFilters = useCallback((patch) => {
    setFilters((prev) => ({ ...prev, ...patch }))
  }, [])
  const { localQ, setLocalQ, onSearchChange } = useDebouncedSearch(updateFilters)

  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(() => new Set())
  const [bulkMode, setBulkMode] = useState(false) // checkboxes + top Approve/Reject only show in bulk mode
  const [confirm, setConfirm] = useState(null) // 'approve' | 'reject'
  const [target, setTarget] = useState(null) // null = bulk (selected rows) | [id] = single row
  const [mutating, setMutating] = useState(false)

  const categories = useMemo(
    () => (catalog.parents || []).filter((row) => row.isActive !== false),
    [catalog.parents],
  )
  const subcategories = useMemo(() => {
    if (!filters.categoryId) return []
    const subs = catalog.childrenByParent?.get(filters.categoryId) || []
    return subs.filter((row) => row.isActive !== false)
  }, [catalog.childrenByParent, filters.categoryId])

  const load = useCallback(async () => {
    setLoading(true)
    const params = {
      q: filters.q || undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
      categoryId: filters.categoryId || undefined,
      subcategoryId: filters.subcategoryId || undefined,
      productId: filters.productId || undefined,
      variantTypeId: filters.variantTypeId || undefined,
      variantValueId: filters.variantValueId || undefined,
    }
    const isAll = !filters.status || filters.status === ALL_STATUS
    const statuses = isAll ? REAL_STATUSES : [filters.status]

    const results = await Promise.all(
      statuses.map((status) =>
        apiClient.get(endpoints.pricingApprovals.list, { status, ...params }),
      ),
    )
    const okCount = results.filter((r) => r.success && Array.isArray(r.data?.items)).length

    if (okCount > 0) {
      const merged = results.flatMap((res, idx) =>
        res.success && Array.isArray(res.data?.items)
          ? res.data.items.map((it) => ({ ...it, status: it.status || statuses[idx] }))
          : [],
      )
      if (statuses.length > 1) {
        merged.sort(
          (a, b) => (new Date(b.changedAt).getTime() || 0) - (new Date(a.changedAt).getTime() || 0),
        )
      }
      setItems(merged)
      if (okCount < results.length) toastError('Some price approvals could not be loaded')
    } else {
      setItems([])
      toastError(results[0]?.error || 'Failed to load price approvals')
    }
    setSelected(new Set())
    setLoading(false)
  }, [filters])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  const paging = useClientPagination(items)

  const isPending = filters.status === 'pending'

  // Only pending rows can be approved / rejected
  const pendingItems = useMemo(() => items.filter((i) => i.status === 'pending'), [items])
  const canBulk = canResolve && pendingItems.length > 0
  const showSelection = bulkMode && canBulk
  const showActionColumn = canResolve && pendingItems.length > 0

  const allSelected = pendingItems.length > 0 && selected.size === pendingItems.length
  const someSelected = selected.size > 0 && selected.size < pendingItems.length

  const selectedItems = useMemo(
    () => pendingItems.filter((i) => selected.has(i.id)),
    [pendingItems, selected],
  )
  const totals = useMemo(
    () => ({
      units: selectedItems.reduce((n, i) => n + Number(i.unitsSold || 0), 0),
      sales: selectedItems.reduce((n, i) => n + Number(i.salesCount || 0), 0),
    }),
    [selectedItems],
  )

  // Rows the confirm dialog / resolve() act on: the clicked row, or the bulk selection.
  const targetItems = useMemo(
    () => (target ? items.filter((i) => target.includes(i.id)) : selectedItems),
    [target, items, selectedItems],
  )
  const targetUnits = useMemo(
    () => targetItems.reduce((n, i) => n + Number(i.unitsSold || 0), 0),
    [targetItems],
  )

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleSelectAll(checked) {
    setSelected(checked ? new Set(pendingItems.map((i) => i.id)) : new Set())
  }

  function handleResetFilters() {
    setLocalQ('')
    setFilters(INITIAL_FILTERS)
  }

  function startBulk() {
    setSelected(new Set())
    setBulkMode(true)
  }

  function cancelBulk() {
    setSelected(new Set())
    setBulkMode(false)
  }

  // row omitted = bulk action on the selected rows; row passed = action on that single row
  function openConfirm(action, row) {
    setTarget(row ? [row.id] : null)
    setConfirm(action)
  }

  function closeConfirm() {
    setConfirm(null)
    setTarget(null)
  }

  async function resolve() {
    const action = confirm
    const wasBulk = !target
    setMutating(true)
    const res = await apiClient.post(endpoints.pricingApprovals.resolve, {
      action,
      ids: targetItems.map((i) => i.id),
    })
    setMutating(false)
    if (!res.success) {
      toastError(res.error || 'Could not update prices')
      return
    }
    const count = res.data?.count ?? targetItems.length
    toastSuccess(
      action === 'approve'
        ? `${count} price(s) approved`
        : `${count} price(s) rejected and reverted`,
    )
    closeConfirm()
    if (wasBulk) setBulkMode(false)
    load()
  }

  const selectAllCheckbox = (
    <Checkbox
      checked={allSelected}
      ref={(el) => {
        if (el) el.indeterminate = someSelected
      }}
      onChange={(e) => handleSelectAll(e.target.checked)}
      aria-label="Select all pending"
    />
  )

  let bulkActions = null
  if (canBulk) {
    bulkActions = showSelection ? (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500">
          {selected.size
            ? `${selected.size} selected · ${totals.units} unit(s) in ${totals.sales} sale(s)`
            : 'Select items to approve or reject'}
        </span>
        <Button size="sm" variant="ghost" disabled={mutating} onClick={cancelBulk}>
          Cancel
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!selected.size || mutating}
          onClick={() => openConfirm('reject')}
        >
          <X className="size-4" />
          Reject
        </Button>
        <Button
          size="sm"
          variant="brand"
          disabled={!selected.size || mutating}
          onClick={() => openConfirm('approve')}
        >
          <Check className="size-4" />
          Approve
        </Button>
      </div>
    ) : (
      <Button size="sm" variant="outline" onClick={startBulk}>
        <ListChecks className="size-4" />
        Bulk action
      </Button>
    )
  }

  return (
    <div className="space-y-6 pb-8">
      <MotionHeader>
        <PageHeader
          eyebrow="Pricing"
          title="Pricing Approval"
          description="Prices changed on the cashier POS by the Local Admin. The POS keeps selling at the new price until you approve or reject it. Rejecting restores the previous price immediately. Sales already made are never changed."
        />
      </MotionHeader>

      <MotionReveal delay={0.04}>
        <CatalogCascadeFilters
          q={localQ}
          from={filters.from}
          to={filters.to}
          categoryId={filters.categoryId}
          subcategoryId={filters.subcategoryId}
          productId={filters.productId}
          variantTypeId={filters.variantTypeId}
          variantValueId={filters.variantValueId}
          status={filters.status}
          showSearch
          showDates
          showStatus
          statusOptions={STATUS_OPTIONS}
          categories={categories}
          subcategories={subcategories}
          title="Filter pricing approvals"
          description="Narrow price changes by date, category, product, variant, or approval status."
          idPrefix="pricing-approval"
          searchPlaceholder="Search name, code, barcode, user…"
          onSearchChange={onSearchChange}
          onChange={updateFilters}
          onReset={handleResetFilters}
        />
      </MotionReveal>

      <MotionReveal delay={0.06}>
        <SurfaceCard
          title="Pricing Approval"
          description="POS price updates awaiting review or previously resolved"
          actions={bulkActions}
        >
          {loading ? (
            <TableRowsSkeleton rows={5} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={TagIcon}
              title={isPending ? 'No price changes waiting' : 'Nothing to show'}
              description={
                isPending ? 'POS price changes will appear here for your approval.' : undefined
              }
            />
          ) : (
            <>
              {/* Mobile cards */}
              <div className="space-y-3 md:hidden">
                {showSelection && (
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-white px-3 py-2">
                    {selectAllCheckbox}
                    <span className="text-xs text-slate-500">
                      Select all pending ({pendingItems.length})
                    </span>
                  </div>
                )}
                {paging.slice.map((row) => {
                  const fullName = productDisplayName(row)
                  const code = displayItemCode({ ...row, id: row.productId })
                  const rowPending = row.status === 'pending'
                  return (
                    <article
                      key={row.id}
                      className="rounded-xl border border-border bg-slate-50/60 px-3 py-3"
                    >
                      <div className="flex items-start gap-3">
                        {showSelection && rowPending && (
                          <Checkbox
                            className="mt-1"
                            checked={selected.has(row.id)}
                            onChange={() => toggle(row.id)}
                            aria-label={`Select ${fullName}`}
                          />
                        )}
                        <ProductImageCell
                          src={row.imageUrl}
                          name={fullName}
                          type={row.productType}
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div>
                            <TruncatedText
                              text={fullName}
                              lines={2}
                              className="text-sm font-semibold text-slate-900"
                            />
                            <p className="font-mono text-[11px] text-slate-400">{code}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {row.productType ? <ProductTypePill type={row.productType} /> : null}
                              <StatusPill status={row.status} />
                            </div>
                          </div>

                          <PriceChangeDisplay
                            oldPrice={row.oldPrice}
                            newPrice={row.newPrice}
                            changeCount={row.changeCount}
                            format={format}
                          />

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                            <div>
                              <span className="font-medium text-slate-800">
                                {row.changedBy || 'POS user'}
                              </span>{' '}
                              <span className="text-slate-400">· {changedByRoleLabel(row)}</span>
                            </div>
                            <span className="text-slate-500">{formatDateTime(row.changedAt)}</span>
                          </div>

                          <p className="text-xs font-medium text-slate-700">
                            {Number(row.unitsSold || 0)} unit(s) | {Number(row.salesCount || 0)}{' '}
                            sale(s)
                          </p>

                          {canResolve && rowPending && (
                            <div className="flex items-center justify-end gap-2 pt-1">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={mutating}
                                onClick={() => openConfirm('reject', row)}
                                aria-label={`Reject price change for ${fullName}`}
                              >
                                <X className="size-4" />
                                Reject
                              </Button>
                              <Button
                                size="sm"
                                variant="brand"
                                disabled={mutating}
                                onClick={() => openConfirm('approve', row)}
                                aria-label={`Approve price change for ${fullName}`}
                              >
                                <Check className="size-4" />
                                Approve
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block">
                <TableScroll className="rounded-lg">
                  <Table scroll={false} className="w-full border-separate border-spacing-0 text-sm">
                    <TableHeader>
                      <TableRow className="text-[11px] tracking-wide text-slate-500 uppercase">
                        {showSelection && (
                          <TableSelectHead className="w-11 align-middle">
                            {selectAllCheckbox}
                          </TableSelectHead>
                        )}
                        <TableHead className="align-middle font-semibold">Product</TableHead>
                        <TableHead className="align-middle font-semibold">Price change</TableHead>
                        <TableHead className="align-middle font-semibold">Changed by</TableHead>
                        <TableHead className="align-middle font-semibold">Date &amp; Time</TableHead>
                        <TableHead className="text-right align-middle font-semibold">
                          Sold Units
                        </TableHead>
                        <TableHead className="align-middle font-semibold">Status</TableHead>
                        {showActionColumn && (
                          <TableHead className="w-28 text-center align-middle font-semibold">
                            Action
                          </TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paging.slice.map((row) => {
                        const fullName = productDisplayName(row)
                        const code = displayItemCode({ ...row, id: row.productId })
                        const rowPending = row.status === 'pending'
                        return (
                          <TableRow key={row.id} className="hover:bg-slate-50">
                            {showSelection && (
                              <TableSelectCell>
                                {rowPending ? (
                                  <Checkbox
                                    checked={selected.has(row.id)}
                                    onChange={() => toggle(row.id)}
                                    aria-label={`Select ${fullName}`}
                                  />
                                ) : null}
                              </TableSelectCell>
                            )}
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <ProductImageCell
                                  src={row.imageUrl}
                                  name={fullName}
                                  type={row.productType}
                                />
                                <div className="min-w-0">
                                  <TruncatedText
                                    text={fullName}
                                    lines={2}
                                    className="font-semibold text-slate-900"
                                  />
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-[11px] text-slate-400">
                                      {code}
                                    </span>
                                    {row.productType ? (
                                      <ProductTypePill type={row.productType} />
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <PriceChangeDisplay
                                oldPrice={row.oldPrice}
                                newPrice={row.newPrice}
                                changeCount={row.changeCount}
                                format={format}
                              />
                            </TableCell>
                            <TableCell>
                              <p className="font-medium text-slate-800">
                                {row.changedBy || 'POS user'}
                              </p>
                              <p className="text-xs text-slate-500">{changedByRoleLabel(row)}</p>
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-slate-600">
                              {formatDateTime(row.changedAt)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              <span className="font-semibold text-slate-900">
                                {Number(row.unitsSold || 0)} unit(s)
                              </span>
                              <span className="mx-1.5 text-slate-300">|</span>
                              <span className="text-slate-600">
                                {Number(row.salesCount || 0)} sale(s)
                              </span>
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              <StatusPill status={row.status} />
                            </TableCell>
                            {showActionColumn && (
                              <TableCell className="text-center">
                                {rowPending ? (
                                  <PricingRowActions
                                    row={row}
                                    name={fullName}
                                    disabled={mutating}
                                    onApprove={(r) => openConfirm('approve', r)}
                                    onReject={(r) => openConfirm('reject', r)}
                                  />
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </TableCell>
                            )}
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </TableScroll>
              </div>

              <TablePagination
                page={paging.page}
                pageCount={paging.pageCount}
                totalItems={paging.total}
                pageSize={paging.pageSize}
                onPageChange={paging.setPage}
                onPageSizeChange={paging.setPageSize}
              />
            </>
          )}
        </SurfaceCard>
      </MotionReveal>

      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => !open && closeConfirm()}
        variant={confirm === 'approve' ? 'success' : 'destructive'}
        title={confirm === 'approve' ? 'Approve POS prices?' : 'Reject POS prices?'}
        description={
          confirm === 'approve'
            ? `${targetItems.length} price change(s) become the official price.`
            : `${targetItems.length} price(s) go back to the previous price right away. ${targetUnits} unit(s) already sold at the POS price stay on record and are tagged as price disputes.`
        }
        confirmLabel={confirm === 'approve' ? 'Approve' : 'Reject'}
        onConfirm={resolve}
        loading={mutating}
      />
    </div>
  )
}

export default PricingApprovalsPage